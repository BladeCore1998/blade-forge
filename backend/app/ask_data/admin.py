"""管理接口只允许访问管理员明确开放的物理表。"""
from hmac import compare_digest
from os import getenv

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pymysql import IntegrityError, MySQLError

from ..check_services import InvalidSetting
from .registry import Definition, connection, definitions, discover, inspect_table, store_definition


def require_admin(response: Response, authorization: str = Header(default="")):
    response.headers["Cache-Control"] = "no-store"
    key = getenv("ASK_ADMIN_TOKEN", "")
    if getenv("ASK_REGISTRY") != "1" or len(key) < 24 or getenv("ASK_TEST_FIXTURE") == "1":
        raise HTTPException(403, "当前环境未开启目录管理")
    if not compare_digest(authorization.encode(), ("Bearer " + key).encode()):
        raise HTTPException(401, "管理密钥无效")


router = APIRouter(prefix="/api/v1/ask/admin", dependencies=[Depends(require_admin)])


def execute(spec=None, save=False):
    try:
        with connection() as db, db.cursor() as cur:
            if not save:
                cur.execute("START TRANSACTION READ ONLY")
            if spec is None:
                return {"tables": discover(cur), "sources": [
                    {"definition": item, "snapshot": snapshot} for item, snapshot in definitions(cur)
                ]}
            snapshot = inspect_table(cur, spec)
            if save:
                store_definition(cur, spec, snapshot)
                db.commit()
            return snapshot
    except IntegrityError as exc:
        raise HTTPException(409, "数据源代号已存在，请刷新目录") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc).splitlines()[0][:128]) from exc
    except (InvalidSetting, MySQLError, OSError) as exc:
        raise HTTPException(503, "目录操作失败，请检查数据库连接与元数据表权限") from exc


@router.get("")
def get_admin():
    return execute()


@router.post("/check")
def check_source(spec: Definition):
    return execute(spec)


@router.post("/save")
def save_source(spec: Definition):
    return execute(spec, save=True)
