"""工作流专用数据库。每个请求独立连接，写入在同一事务中校验并提交。"""

import json
import logging
import sqlite3
from contextlib import closing, contextmanager
from os import getenv
from pathlib import Path
from time import monotonic, sleep

from fastapi import HTTPException

from .migrations.runner import ROOT, migrate_sqlite
from .workflow_roster import read_snapshot, read_template, restore_run, roster

DEFAULT_DB = Path(__file__).resolve().parents[1] / "data" / "workflow.sqlite3"
logger = logging.getLogger("uvicorn.error")


def database_path() -> Path:
    return Path(getenv("WORKFLOW_DB_PATH") or DEFAULT_DB)


def migrate():
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path, isolation_level=None, timeout=30)) as db:
        # 同时首次打开时，切换 WAL 可能直接返回 SQLITE_BUSY，不等待连接超时。
        deadline = monotonic() + 30
        while True:
            try:
                db.execute("PRAGMA journal_mode=WAL").fetchone()
                break
            except sqlite3.OperationalError as exc:
                if exc.sqlite_errorcode != sqlite3.SQLITE_BUSY or monotonic() >= deadline:
                    raise
                sleep(0.05)
        migrate_sqlite(db, ROOT / "sqlite")


@contextmanager
def transaction(*, write: bool):
    path = database_path()
    try:
        with closing(sqlite3.connect(path, isolation_level=None, timeout=15)) as db, db:
            db.execute("PRAGMA foreign_keys = ON")
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
    except (OSError, sqlite3.Error) as exc:
        code = getattr(exc, "sqlite_errorname", None) or getattr(exc, "errno", None)
        logger.error("工作流数据库%s事务失败（%s，错误码 %s）", "写" if write else "读", type(exc).__name__, code)
        raise HTTPException(503, "工作流数据库暂时不可用") from exc


def definitions(db, key: str) -> list[dict]:
    rows = db.execute("SELECT definition FROM workflow_configs WHERE space_id=? ORDER BY rowid", (key,))
    return [read_template(row[0]) for row in rows]


def save_definition(db, key: str, template: dict):
    db.execute("INSERT INTO workflow_configs (space_id, id, definition) VALUES (?, ?, ?)",
               (key, template["id"], json.dumps(dict(template, roleNames=roster().names), ensure_ascii=False)))


def definition(db, key: str, config_id: str) -> dict:
    row = db.execute("SELECT definition FROM workflow_configs WHERE space_id=? AND id=?", (key, config_id)).fetchone()
    if not row:
        raise HTTPException(404, "未找到工作流配置")
    return read_template(row[0])


def instances(db, key: str, run_id: str | None = None) -> list[dict]:
    query = "SELECT id, config_id, status, version, state FROM workflow_instances WHERE space_id=?"
    log = """SELECT d.instance_id, d.node_id, d.role_id, d.action, d.to_role_id, d.decided_at
             FROM workflow_decisions d JOIN workflow_instances i ON i.id=d.instance_id WHERE i.space_id=?"""
    args = [key]
    if run_id is not None:
        query += " AND id=?"
        log += " AND i.id=?"
        args.append(run_id)
    result = {}
    templates = {}
    for uid, config, status, version, state in db.execute(query + " ORDER BY rowid DESC", args):
        instance, aliases = read_snapshot(state)
        if aliases:
            if config not in templates:
                templates[config] = definition(db, key, config)
            restore_run(instance, aliases, templates[config])
        result[uid] = dict(instance, id=uid, templateId=config, status=status, version=version, decisions=[])
    for uid, node, role, action, target, at in db.execute(log + " ORDER BY d.instance_id, d.version", args):
        entry = dict(nodeId=node, roleId=role, action=action, time=at)
        if target:
            entry["toRoleId"] = target
        result[uid]["decisions"].append(entry)
    return list(result.values())


def _state(run: dict) -> str:
    data = {k: v for k, v in run.items() if k not in {"id", "templateId", "status", "version", "decisions"}}
    return json.dumps(dict(data, roleNames=roster().names), ensure_ascii=False)


def insert_instance(db, key: str, run: dict):
    db.execute("""INSERT INTO workflow_instances (id, space_id, config_id, status, version, state)
                  VALUES (?, ?, ?, ?, ?, ?)""",
               (run["id"], key, run["templateId"], run["status"], run["version"], _state(run)))


def update_instance(db, key: str, run: dict, *, decision: bool):
    if decision:
        event = run["decisions"][-1]
        db.execute("""INSERT INTO workflow_decisions
                      (instance_id, version, node_id, role_id, action, to_role_id, decided_at)
                      VALUES (?, ?, ?, ?, ?, ?, ?)""",
                   (run["id"], run["version"], event["nodeId"], event["roleId"], event["action"],
                    event.get("toRoleId"), event["time"]))
    db.execute("UPDATE workflow_instances SET status=?, version=?, state=? WHERE space_id=? AND id=?",
               (run["status"], run["version"], _state(run), key, run["id"]))
