import os
from unittest.mock import patch

import pytest
from redis.exceptions import AuthenticationError

from app.check_services import main


@pytest.fixture(autouse=True)
def clear_service_settings(monkeypatch):
    for key in list(os.environ):
        if key.startswith(("REDIS_", "MYSQL_", "RUSTFS_")):
            monkeypatch.delenv(key)


def test_no_addresses_are_not_reported_as_success(capsys):
    assert main() != 0
    output = capsys.readouterr().out
    for service in ("Redis", "MySQL", "RustFS"):
        assert f"{service} 跳过" in output


def test_redis_uses_the_configured_database(monkeypatch, capsys):
    monkeypatch.setenv("REDIS_HOST", "cache.test")
    monkeypatch.setenv("REDIS_PORT", "6380")
    monkeypatch.setenv("REDIS_DB", "3")
    monkeypatch.setenv("REDIS_USERNAME", "reader")
    monkeypatch.setenv("REDIS_PASSWORD", "private-password")

    with patch("redis.Redis") as connect:
        client = connect.return_value.__enter__.return_value
        client.ping.return_value = True
        assert main() == 0
        options = connect.call_args.kwargs
        assert (options["host"], options["port"], options["db"]) == ("cache.test", 6380, 3)
        assert (options["username"], options["password"]) == ("reader", "private-password")
        client.ping.assert_called_once_with()
    output = capsys.readouterr().out
    assert "Redis 通过" in output
    assert "private-password" not in output


def test_redis_auth_failure_is_distinct_from_unreachable_service(monkeypatch, capsys):
    monkeypatch.setenv("REDIS_HOST", "cache.test")
    with patch("redis.Redis", side_effect=AuthenticationError("private details")):
        assert main() != 0
    output = capsys.readouterr().out
    assert "认证失败" in output and "REDIS_USERNAME" in output and "REDIS_PASSWORD" in output
    assert "private" not in output and "cache.test" not in output


def test_mysql_queries_only_a_constant_in_the_selected_database(monkeypatch, capsys):
    monkeypatch.setenv("MYSQL_HOST", "db.test")
    monkeypatch.setenv("MYSQL_PORT", "3307")
    monkeypatch.setenv("MYSQL_USER", "reader")
    monkeypatch.setenv("MYSQL_PASSWORD", "private-password")
    monkeypatch.setenv("MYSQL_DATABASE", "catalog")

    with patch("pymysql.connect") as connect:
        connection = connect.return_value.__enter__.return_value
        cursor = connection.cursor.return_value.__enter__.return_value
        cursor.fetchone.return_value = (1,)
        assert main() == 0
        options = connect.call_args.kwargs
        assert (options["host"], options["port"], options["database"]) == ("db.test", 3307, "catalog")
        assert (options["user"], options["password"]) == ("reader", "private-password")
        cursor.execute.assert_called_once_with("SELECT 1")
    assert "MySQL 通过" in capsys.readouterr().out


@pytest.mark.parametrize("bucket", ["reports", ""])
def test_rustfs_checks_the_configured_s3_endpoint(monkeypatch, capsys, bucket):
    monkeypatch.setenv("RUSTFS_ENDPOINT", "https://storage.test:9000")
    monkeypatch.setenv("RUSTFS_ACCESS_KEY", "reader")
    monkeypatch.setenv("RUSTFS_SECRET_KEY", "private-key")
    monkeypatch.setenv("RUSTFS_REGION", "eu-west-1")
    monkeypatch.setenv("RUSTFS_BUCKET", bucket)

    with patch("boto3.client") as connect:
        client = connect.return_value
        assert main() == 0
        options = connect.call_args.kwargs
        assert options["endpoint_url"] == "https://storage.test:9000"
        assert options["region_name"] == "eu-west-1"
        assert options["aws_access_key_id"] == "reader"
        assert options["aws_secret_access_key"] == "private-key"
        if bucket:
            client.head_bucket.assert_called_once_with(Bucket="reports")
            client.list_buckets.assert_not_called()
        else:
            client.list_buckets.assert_called_once_with()
        client.close.assert_called_once_with()
    assert "RustFS 通过" in capsys.readouterr().out


def test_failure_is_redacted_and_other_services_still_run(monkeypatch, capsys):
    monkeypatch.setenv("REDIS_HOST", "cache.test")
    monkeypatch.setenv("RUSTFS_ENDPOINT", "https://storage.test")
    monkeypatch.setenv("RUSTFS_ACCESS_KEY", "reader")
    monkeypatch.setenv("RUSTFS_SECRET_KEY", "private-key")
    with patch("redis.Redis", side_effect=ConnectionError("private details")), patch("boto3.client"):
        assert main() != 0
    output = capsys.readouterr()
    assert "Redis 失败" in output.out
    assert "RustFS 通过" in output.out
    assert "private" not in output.out + output.err


@pytest.mark.parametrize(("settings", "invalid_key"), [
    ({"REDIS_HOST": "cache.test", "REDIS_PORT": "0"}, "REDIS_PORT"),
    ({"REDIS_HOST": "cache.test", "REDIS_DB": "-1"}, "REDIS_DB"),
    ({"MYSQL_HOST": "db.test", "MYSQL_PORT": "65536"}, "MYSQL_PORT"),
    ({"MYSQL_HOST": "db.test", "MYSQL_DATABASE": ""}, "MYSQL_DATABASE"),
    ({"MYSQL_HOST": "db.test"}, "MYSQL_PASSWORD"),
    ({"RUSTFS_ENDPOINT": "storage.test:9000"}, "RUSTFS_ENDPOINT"),
    ({"RUSTFS_ENDPOINT": "https://user:secret@storage.test"}, "RUSTFS_ENDPOINT"),
    ({"RUSTFS_ENDPOINT": "https://storage.test"}, "RUSTFS_ACCESS_KEY"),
    ({"RUSTFS_ENDPOINT": "https://storage.test", "RUSTFS_ACCESS_KEY": "reader"}, "RUSTFS_SECRET_KEY"),
])
def test_invalid_settings_identify_the_key_before_connecting(monkeypatch, capsys, settings, invalid_key):
    for key, value in settings.items():
        monkeypatch.setenv(key, value)
    with patch("redis.Redis") as redis, patch("pymysql.connect") as mysql, patch("boto3.client") as s3:
        assert main() != 0
        assert invalid_key in capsys.readouterr().out
        redis.assert_not_called()
        mysql.assert_not_called()
        s3.assert_not_called()
