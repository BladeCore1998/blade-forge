"""按需测试后端配置的外部服务，不参与站点就绪检查。"""

from contextlib import closing
from os import getenv
from urllib.parse import urlsplit

import boto3
import pymysql
import redis
from botocore.config import Config
from pymysql.constants import CLIENT
from redis.backoff import NoBackoff
from redis.retry import Retry

TIMEOUT = 3


class InvalidSetting(ValueError):
    """仅包含可安全展示的环境变量名。"""


def required(key: str, default: str = "") -> str:
    value = getenv(key, default)
    if not value.strip():
        raise InvalidSetting(key)
    return value


def number(key: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(getenv(key, str(default)))
    except ValueError:
        raise InvalidSetting(key) from None
    if not minimum <= value <= maximum:
        raise InvalidSetting(key)
    return value


def check_redis(host: str) -> None:
    with redis.Redis(
        host=host,
        port=number("REDIS_PORT", 6379, 1, 65535),
        db=number("REDIS_DB", 0, 0, 2**31 - 1),
        username=getenv("REDIS_USERNAME") or None,
        password=getenv("REDIS_PASSWORD") or None,
        socket_connect_timeout=TIMEOUT,
        socket_timeout=TIMEOUT,
        retry=Retry(NoBackoff(), 0),
    ) as client:
        if not client.ping():
            raise ConnectionError


def mysql_connection(host: str, *, timeout: int = TIMEOUT, migration: bool = False):
    dedicated = migration and (getenv("MYSQL_MIGRATION_USER") or getenv("MYSQL_MIGRATION_PASSWORD"))
    return pymysql.connect(
        host=host,
        port=number("MYSQL_PORT", 3306, 1, 65535),
        database=required("MYSQL_DATABASE", "blade_forge"),
        user=required("MYSQL_MIGRATION_USER") if dedicated else required("MYSQL_USER", "forge"),
        password=required("MYSQL_MIGRATION_PASSWORD" if dedicated else "MYSQL_PASSWORD"),
        client_flag=CLIENT.MULTI_STATEMENTS if migration else 0,
        connect_timeout=timeout,
        read_timeout=timeout,
        write_timeout=timeout,
    )


def check_mysql(host: str) -> None:
    with mysql_connection(host) as connection, connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        if cursor.fetchone() != (1,):
            raise ConnectionError


def rustfs_client(endpoint: str, *, read_timeout: int = TIMEOUT):
    try:
        url = urlsplit(endpoint)
        port = url.port
    except ValueError:
        raise InvalidSetting("RUSTFS_ENDPOINT") from None
    if (
        url.scheme not in ("http", "https") or not url.hostname or port == 0
        or url.username is not None or url.path not in ("", "/") or url.query or url.fragment
    ):
        raise InvalidSetting("RUSTFS_ENDPOINT")
    return boto3.client(
        "s3",
        endpoint_url=endpoint.rstrip("/"),
        aws_access_key_id=required("RUSTFS_ACCESS_KEY"),
        aws_secret_access_key=required("RUSTFS_SECRET_KEY"),
        region_name=required("RUSTFS_REGION", "us-east-1"),
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            connect_timeout=TIMEOUT,
            read_timeout=read_timeout,
            retries={"total_max_attempts": 1},
        ),
    )


def check_rustfs(endpoint: str) -> None:
    with closing(rustfs_client(endpoint)) as client:
        bucket = getenv("RUSTFS_BUCKET", "").strip()
        if bucket:
            client.head_bucket(Bucket=bucket)
        else:
            client.list_buckets()


def main() -> int:
    checks = (
        ("Redis", "REDIS_HOST", check_redis),
        ("MySQL", "MYSQL_HOST", check_mysql),
        ("RustFS", "RUSTFS_ENDPOINT", check_rustfs),
    )
    checked = False
    failed = False
    for name, key, check in checks:
        address = getenv(key, "").strip()
        if not address:
            print(f"{name} 跳过（未配置 {key}）")
            continue
        checked = True
        try:
            check(address)
        except InvalidSetting as exc:
            print(f"{name} 失败（请检查 {exc}）")
            failed = True
        except redis.exceptions.AuthenticationError:
            print("Redis 失败（已连接，认证失败。请核对 REDIS_HOST、REDIS_PORT、"
                  "REDIS_USERNAME（留空使用 default）和 REDIS_PASSWORD）")
            failed = True
        except Exception as exc:
            # 各驱动的异常正文可能包含连接信息，只显示异常类型。
            print(f"{name} 失败（{type(exc).__name__}）")
            failed = True
        else:
            print(f"{name} 通过")
    return 0 if checked and not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
