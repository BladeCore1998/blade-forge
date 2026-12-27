import os
import shutil
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from uuid import uuid4

import pymysql
import pytest
from fastapi.testclient import TestClient

from app import brief_demo, workflow_store
from app.check_services import InvalidSetting
from app.main import app
from app.migrations.runner import ROOT, MigrationError, migrate_mysql, migrate_sqlite


@pytest.fixture
def workflow_db(tmp_path, monkeypatch):
    path = tmp_path / "data" / "workflow.sqlite3"
    monkeypatch.setenv("WORKFLOW_DB_PATH", str(path))
    monkeypatch.delenv("MYSQL_HOST", raising=False)
    monkeypatch.delenv("MYSQL_MIGRATION_USER", raising=False)
    monkeypatch.delenv("MYSQL_MIGRATION_PASSWORD", raising=False)
    monkeypatch.delenv("ASK_TEST_FIXTURE", raising=False)
    return path


def test_startup_migrates_before_requests_and_preserves_workflow_on_restart(workflow_db, monkeypatch):
    from app.workflow_roster import Roster
    empty = Roster(dict(roles=[], groups={}, templates=[], samples=[]))
    monkeypatch.setattr("app.workflow.roster", lambda: empty)
    with TestClient(app) as client:
        assert workflow_db.is_file()
        with closing(sqlite3.connect(workflow_db)) as db:
            history = db.execute("SELECT * FROM bf_schema_migrations").fetchall()
            assert history and db.execute("PRAGMA user_version").fetchone() == (len(history),)
        session = client.post("/api/v1/workflow/sessions").json()

    with TestClient(app) as client, closing(sqlite3.connect(workflow_db)) as db:
        assert db.execute("SELECT * FROM bf_schema_migrations").fetchall() == history
        restored = client.post("/api/v1/workflow/sessions", json={"sessionId": session["sessionId"]})
        assert restored.json() == session


def test_concurrent_startup_migrates_empty_workflow_only_once(workflow_db):
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = [pool.submit(workflow_store.migrate) for _ in range(6)]
        for result in results:
            result.result()
    with closing(sqlite3.connect(workflow_db)) as db:
        assert db.execute("SELECT version FROM bf_schema_migrations WHERE version=1").fetchall() == [(1,)]


def test_legacy_sqlite_adoption_and_incremental_upgrade_preserve_data(workflow_db, tmp_path):
    workflow_db.parent.mkdir()
    release = tmp_path / "release"
    release.mkdir()
    shutil.copy(ROOT / "sqlite" / "V001__workflow.sql", release)
    with closing(sqlite3.connect(workflow_db, isolation_level=None)) as db:
        db.execute("CREATE TABLE workflow_spaces (id TEXT PRIMARY KEY, active_config TEXT, active_run TEXT)")
        db.execute("INSERT INTO workflow_spaces VALUES ('original', 'config', NULL)")
        db.execute("PRAGMA user_version = 1")
        migrate_sqlite(db, release)
        second = release / "V002__name.sql"
        second.write_bytes(b"ALTER TABLE workflow_spaces ADD COLUMN name TEXT;\r\n"
                           b"UPDATE workflow_spaces SET name='a;b';\r\n")
        migrate_sqlite(db, release)
        second.write_bytes(second.read_bytes().replace(b"\r\n", b"\n"))
        migrate_sqlite(db, release)
        assert db.execute("SELECT active_config, name FROM workflow_spaces").fetchall() == [("config", "a;b")]
        assert db.execute("PRAGMA user_version").fetchone() == (2,)
        second.write_text("DELETE FROM workflow_spaces;", encoding="utf-8")
        with pytest.raises(MigrationError, match="校验失败"):
            migrate_sqlite(db, release)
        assert db.execute("SELECT id FROM workflow_spaces").fetchall() == [("original",)]


@pytest.mark.parametrize("statement", ["INSERT INTO missing VALUES (1)", "COMMIT"])
def test_sqlite_failed_upgrade_rolls_back_schema_data_and_history(tmp_path, statement):
    (tmp_path / "V001__start.sql").write_text("CREATE TABLE t (id INTEGER); INSERT INTO t VALUES (7);")
    with closing(sqlite3.connect(":memory:", isolation_level=None)) as db:
        migrate_sqlite(db, tmp_path)
        (tmp_path / "V002__broken.sql").write_text(
            f"ALTER TABLE t ADD COLUMN name TEXT; DELETE FROM t; {statement};")
        with pytest.raises(MigrationError, match="V002"):
            migrate_sqlite(db, tmp_path)
        assert db.execute("SELECT * FROM t").fetchall() == [(7,)]
        assert db.execute("PRAGMA user_version").fetchone() == (1,)
        assert db.execute("SELECT version FROM bf_schema_migrations").fetchall() == [(1,)]


def test_startup_rejects_incompatible_legacy_workflow_without_marking_it_migrated(workflow_db):
    workflow_db.parent.mkdir()
    with closing(sqlite3.connect(workflow_db)) as db:
        db.execute("CREATE TABLE workflow_spaces (id TEXT PRIMARY KEY)")
        db.execute("PRAGMA user_version = 1")
        with pytest.raises(MigrationError, match="V001"), TestClient(app):
            pytest.fail("不应进入服务状态")
        assert db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall() == [("workflow_spaces",)]


def test_brief_demo_has_independent_migrations_without_writing_to_workflow(workflow_db, monkeypatch):
    monkeypatch.setitem(brief_demo.QUERIES, "versions", "SELECT filename FROM bf_schema_migrations ORDER BY version")
    with TestClient(app), closing(sqlite3.connect(workflow_db)) as db:
        assert brief_demo.query_demo("versions")[0]["filename"] == "V001__bookstore.sql"
        assert db.execute("SELECT name FROM sqlite_master WHERE name='orders'").fetchone() is None


@pytest.mark.parametrize("name", ["V01__duplicate.sql", "V003__gap.sql", "forgot_version.sql"])
def test_bad_release_is_rejected_before_applying_any_sql(tmp_path, name):
    (tmp_path / "V001__start.sql").write_text("CREATE TABLE t (id INT);", encoding="utf-8")
    (tmp_path / name).write_text("SELECT 1;", encoding="utf-8")
    with closing(sqlite3.connect(":memory:")) as db:
        with pytest.raises(MigrationError):
            migrate_sqlite(db, tmp_path)
        assert db.execute("SELECT name FROM sqlite_master").fetchall() == []


def test_only_isolated_fixture_skips_configured_mysql_on_startup(workflow_db, monkeypatch):
    monkeypatch.setenv("MYSQL_HOST", "127.0.0.1")
    monkeypatch.setenv("MYSQL_PASSWORD", "")
    monkeypatch.setenv("ASK_TEST_FIXTURE", "1")
    with TestClient(app) as client:
        assert client.get("/api/v1/ready").status_code == 200
    monkeypatch.delenv("ASK_TEST_FIXTURE")
    with pytest.raises(InvalidSetting, match="MYSQL_PASSWORD"), TestClient(app):
        pytest.fail("配置不完整时不应启动")


@pytest.fixture
def mysql_db(workflow_db, monkeypatch):
    """只在显式提供的本机测试实例上创建随机临时库。"""
    port = os.getenv("TEST_MYSQL_PORT")
    if not port:
        pytest.skip("未配置本机 TEST_MYSQL_PORT")
    database = "bf_test_" + uuid4().hex
    password = os.environ["TEST_MYSQL_PASSWORD"]
    monkeypatch.setenv("MYSQL_HOST", "127.0.0.1")
    monkeypatch.setenv("MYSQL_PORT", port)
    monkeypatch.setenv("MYSQL_DATABASE", database)
    monkeypatch.setenv("MYSQL_USER", "root")
    monkeypatch.setenv("MYSQL_PASSWORD", password)
    with pymysql.connect(host="127.0.0.1", port=int(port), user="root", password=password,
                         autocommit=True) as db, db.cursor() as cur:
        cur.execute(f"CREATE DATABASE `{database}`")
        try:
            cur.execute(f"USE `{database}`")
            yield cur
        finally:
            cur.execute(f"DROP DATABASE `{database}`")


def test_startup_adopts_existing_mysql_tables_and_keeps_demo_data_optional(mysql_db):
    mysql_db.execute("""CREATE TABLE bf_ask_sales_demo_v1 (
        sold_on CHAR(10) NOT NULL, region VARCHAR(12) NOT NULL, channel VARCHAR(12) NOT NULL,
        category VARCHAR(12) NOT NULL, paid_orders INT NOT NULL, units INT NOT NULL,
        sales_cents BIGINT NOT NULL, cost_cents BIGINT NOT NULL,
        PRIMARY KEY (sold_on, region, channel, category))""")
    mysql_db.execute("INSERT INTO bf_ask_sales_demo_v1 VALUES ('2026-01-01','华东','门店','背包',1,1,200,100)")
    with TestClient(app):
        mysql_db.execute("SHOW TABLES")
        assert {row[0] for row in mysql_db.fetchall()} >= {
            "bf_ask_sales_demo_v1", "bf_ask_coffee_demo_v1", "bf_ask_books_demo_v1", "bf_ask_cinema_demo_v1",
            "bf_ask_sources_v1", "bf_ask_metrics_v1", "bf_ask_bakery_demo_v1", "bf_ask_public_rides_v1",
            "bf_schema_migrations",
        }
        mysql_db.execute("SELECT * FROM bf_schema_migrations ORDER BY version")
        history = mysql_db.fetchall()
        assert history and all(row[3] for row in history)
    with TestClient(app):
        mysql_db.execute("SELECT * FROM bf_schema_migrations ORDER BY version")
        assert mysql_db.fetchall() == history
        mysql_db.execute("SELECT sales_cents FROM bf_ask_sales_demo_v1")
        assert mysql_db.fetchall() == ((200,),)
        mysql_db.execute("SELECT COUNT(*) FROM bf_ask_books_demo_v1")
        assert mysql_db.fetchone() == (0,)


def test_demo_commands_migrate_before_seeding_and_keep_existing_registry(mysql_db):
    from app.ask_data import bootstrap, rides_demo, seed

    rides_demo.prepare()
    mysql_db.execute("SELECT COUNT(*) FROM bf_schema_migrations WHERE applied_at IS NOT NULL")
    assert mysql_db.fetchone()[0] >= 3
    # 模拟后续版本添加可选列，旧版填数命令仍应按原字段写入。
    mysql_db.execute("ALTER TABLE bf_ask_bakery_demo_v1 ADD COLUMN source_note TEXT")
    mysql_db.execute("ALTER TABLE bf_ask_public_rides_v1 ADD COLUMN source_note TEXT")
    mysql_db.execute("DELETE FROM bf_ask_public_rides_v1")
    rides_demo.prepare()
    assert seed.main() == 0
    bootstrap.bootstrap()
    mysql_db.execute("UPDATE bf_ask_sources_v1 SET revision=7 WHERE code='bakery'")
    bootstrap.bootstrap()
    with TestClient(app):
        mysql_db.execute("SELECT COUNT(*), MAX(revision) FROM bf_ask_sources_v1")
        assert mysql_db.fetchone() == (5, 7)
        mysql_db.execute("SELECT COUNT(*) FROM bf_ask_public_rides_v1")
        assert mysql_db.fetchone() == (17520,)


def test_mysql_partial_ddl_blocks_startup_and_blind_replay(mysql_db):
    mysql_db.execute("CREATE TABLE bf_ask_coffee_demo_v1 (id INT PRIMARY KEY)")
    with pytest.raises(MigrationError, match="V001.*1054"), TestClient(app):
        pytest.fail("旧表缺列时不应启动")
    mysql_db.execute("SELECT version, applied_at FROM bf_schema_migrations")
    assert mysql_db.fetchall() == ((1, None),)
    with pytest.raises(MigrationError, match="未完成"), TestClient(app):
        pytest.fail("不能重放部分提交的迁移")


def test_mysql_uses_separate_migration_credentials_and_checks_history(mysql_db, monkeypatch):
    monkeypatch.setenv("MYSQL_MIGRATION_USER", "root")
    monkeypatch.setenv("MYSQL_MIGRATION_PASSWORD", os.environ["TEST_MYSQL_PASSWORD"])
    monkeypatch.setenv("MYSQL_USER", "unavailable_runtime_user")
    with TestClient(app):
        mysql_db.execute("UPDATE bf_schema_migrations SET checksum='modified' WHERE version=1")
    with pytest.raises(MigrationError, match="校验失败"), TestClient(app):
        pytest.fail("不能忽略校验失败")


def test_mysql_workers_apply_pending_sql_once_and_detect_downgrade(mysql_db, tmp_path):
    with TestClient(app):
        mysql_db.execute("INSERT INTO bf_ask_public_rides_v1 VALUES ('2025-01-01','西湖站','月卡','通勤车',1,2,3,4)")
    release = shutil.copytree(ROOT / "mysql", tmp_path / "release")
    version = len(list(release.glob("*.sql"))) + 1
    (release / f"V{version:03}__add_note.sql").write_text(
        "ALTER TABLE bf_ask_public_rides_v1 ADD COLUMN note VARCHAR(32);"
        "UPDATE bf_ask_public_rides_v1 SET note='a;b';", encoding="utf-8")
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(migrate_mysql, [release] * 4))
    mysql_db.execute("SELECT station, note FROM bf_ask_public_rides_v1")
    assert mysql_db.fetchall() == (("西湖站", "a;b"),)
    with pytest.raises(MigrationError, match=f"V{version}"), TestClient(app):
        pytest.fail("旧版应用不应启动")
