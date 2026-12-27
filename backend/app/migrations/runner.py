"""按数据库独立记录版本。文件按 UTF-8 读取，统一换行后校验。"""

import hashlib
import logging
import re
import sqlite3
from dataclasses import dataclass
from os import getenv
from pathlib import Path

import pymysql

from ..check_services import mysql_connection, required

logger = logging.getLogger("uvicorn.error")
ROOT = Path(__file__).parent
HISTORY = """CREATE TABLE IF NOT EXISTS bf_schema_migrations (
    version INTEGER PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMP NULL DEFAULT NULL
)"""
READ_HISTORY = "SELECT version, filename, checksum, applied_at FROM bf_schema_migrations ORDER BY version"


class MigrationError(RuntimeError):
    pass


@dataclass(frozen=True)
class Migration:
    version: int
    filename: str
    sql: str
    checksum: str


def scripts(directory: Path) -> list[Migration]:
    migrations = []
    for path in directory.glob("*.sql"):
        match = re.fullmatch(r"V([0-9]+)__[a-zA-Z0-9_]+\.sql", path.name)
        sql = path.read_text(encoding="utf-8-sig")
        if not match or not sql.strip():
            raise MigrationError(f"迁移文件名无效或内容为空，{path.name}")
        digest = hashlib.sha256(sql.encode()).hexdigest()
        migrations.append(Migration(int(match[1]), path.name, sql, digest))
    migrations.sort(key=lambda m: m.version)
    if not migrations or any(m.version != i for i, m in enumerate(migrations, 1)):
        raise MigrationError(f"{directory.name} 迁移版本必须从 1 开始连续且唯一")
    return migrations


def pending(migrations, history):
    for i, (version, filename, checksum, applied_at) in enumerate(history):
        if i >= len(migrations) or migrations[i].version != version:
            raise MigrationError(f"数据库版本 V{version} 与发布包不匹配")
        migration = migrations[i]
        if (filename, checksum) != (migration.filename, migration.checksum):
            raise MigrationError(f"已执行的迁移校验失败，{migration.filename}")
        if applied_at is None:
            raise MigrationError(f"迁移未完成，请先检查数据库，{migration.filename}")
    return migrations[len(history):]


def _no_transaction_control(action, *_):
    # 事务只能由迁移器提交，防止脚本中的 COMMIT 把结构和版本记录分开。
    return sqlite3.SQLITE_DENY if action == sqlite3.SQLITE_TRANSACTION else sqlite3.SQLITE_OK


def _execute_sqlite(db: sqlite3.Connection, migration: Migration):
    # executescript 会先提交外层事务。让 SQLite 识别引号、注释和触发器中的分号。
    start = 0
    for end in re.finditer(";", migration.sql):
        statement = migration.sql[start:end.end()]
        if sqlite3.complete_statement(statement):
            db.execute(statement)
            start = end.end()
    if tail := migration.sql[start:].strip():
        db.execute(tail)


def migrate_sqlite(db: sqlite3.Connection, directory: Path) -> None:
    migrations = scripts(directory)
    db.execute("PRAGMA foreign_keys = ON")
    with db:
        db.execute("BEGIN IMMEDIATE")
        db.execute(HISTORY)
        history = db.execute(READ_HISTORY).fetchall()
        version = db.execute("PRAGMA user_version").fetchone()[0]
        # 原工作流只记录了 user_version=1，重放幂等的首版以接管旧库。
        if version != len(history) and not (not history and version == 1):
            raise MigrationError(f"SQLite user_version={version} 与迁移记录不一致")
        for migration in pending(migrations, history):
            try:
                db.set_authorizer(_no_transaction_control)
                try:
                    _execute_sqlite(db, migration)
                finally:
                    db.set_authorizer(None)
                db.execute("INSERT INTO bf_schema_migrations (version, filename, checksum, applied_at) "
                           "VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                           (migration.version, migration.filename, migration.checksum))
                db.execute(f"PRAGMA user_version = {migration.version}")
            except sqlite3.Error as exc:
                raise MigrationError(f"SQLite 迁移失败，{migration.filename}") from exc
    if len(history) < len(migrations):
        logger.info("SQLite %s 已迁移至 V%s", directory.name, migrations[-1].version)


def _apply_mysql(db, cur, migrations):
    try:
        cur.execute(READ_HISTORY)
    except pymysql.err.ProgrammingError as exc:
        if exc.args[0] != 1146:  # 首次建库。日常重启只需读取已有的迁移表。
            raise
        cur.execute(HISTORY + " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")
        cur.execute(READ_HISTORY)
    for migration in pending(migrations, cur.fetchall()):
        # MySQL DDL 会隐式提交。中断后保留未完成标记，避免重复执行部分成功的 SQL。
        try:
            cur.execute("INSERT INTO bf_schema_migrations (version, filename, checksum) VALUES (%s, %s, %s)",
                        (migration.version, migration.filename, migration.checksum))
            db.commit()
            cur.execute(migration.sql)
            while cur.nextset():
                pass  # 后续语句的错误也必须阻止启动。
            cur.execute("UPDATE bf_schema_migrations SET applied_at = CURRENT_TIMESTAMP WHERE version = %s",
                        (migration.version,))
            db.commit()
            logger.info("MySQL 迁移完成 %s", migration.filename)
        except pymysql.MySQLError as exc:
            db.rollback()
            raise MigrationError(f"MySQL 迁移失败，{migration.filename}，错误码 {exc.args[0]}") from None


def migrate_mysql(directory: Path = ROOT / "mysql") -> None:
    migrations = scripts(directory)
    host = required("MYSQL_HOST")
    database = required("MYSQL_DATABASE", "blade_forge")
    lock = "blade-forge:" + hashlib.sha256(database.lower().encode()).hexdigest()[:48]
    try:
        with mysql_connection(host, timeout=120, migration=True) as db, db.cursor() as cur:
            cur.execute("SELECT GET_LOCK(%s, 30)", (lock,))
            if cur.fetchone() != (1,):
                raise MigrationError("无法取得 MySQL 迁移锁")
            # 专用连接关闭时也会释放会话锁，包括 SQL 失败和连接中断。
            _apply_mysql(db, cur, migrations)
            cur.execute("SELECT RELEASE_LOCK(%s)", (lock,))
    except pymysql.MySQLError as exc:
        raise MigrationError(f"MySQL 迁移连接或版本检查失败，错误码 {exc.args[0]}") from None


def migrate_configured_mysql() -> None:
    if getenv("MYSQL_HOST", "").strip() and getenv("ASK_TEST_FIXTURE") != "1":
        migrate_mysql()
