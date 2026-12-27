"""关系问数接口。管理员会话与公开演示隔离，模型只接收允许的表结构。"""
from os import getenv

from fastapi import APIRouter, Header, HTTPException, Response
from pydantic import ValidationError
from pymysql import MySQLError

from ..check_services import InvalidSetting
from .admin import require_admin
from .agent import ask_config
from .data import read_session, retry_read
from .relational_agent import DEEP, RelRequest, analyze, decide, model_tables
from .schema_graph import Ambiguous, inspect

router = APIRouter(prefix="/api/v1/ask/relations")


def access(response, authorization):
    response.headers["Cache-Control"] = "no-store"
    if getenv("ASK_REGISTRY") != "1" or getenv("ASK_TEST_FIXTURE") == "1":
        raise HTTPException(403, "当前环境未启用 MySQL 关联问数")
    if authorization:
        require_admin(response, authorization)
    return bool(authorization)


def read(operation, *args):
    try:
        return retry_read(operation, *args)
    except Ambiguous as exc:
        raise HTTPException(422, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(422, "请检查指标、分组、日期和展示数量") from exc
    except (MySQLError, InvalidSetting, OSError) as exc:
        raise HTTPException(503, "暂时无法完成查询，请检查表权限或缩小分析范围") from exc


def scan(private):
    with read_session() as (cur, _):
        return inspect(cur, private, examples=True)


@router.get("/schema")
def schema(response: Response, authorization: str = Header(default="")):
    private = access(response, authorization)
    graph = read(scan, private)
    return {**graph.describe(), "private": private,
            "modelTables": sorted(set(graph.tables) & model_tables(private)) if ask_config() else []}


def run(private, request, prepared=None):
    with read_session() as (cur, _):
        graph = inspect(cur, private, examples=not prepared and not request.plan).focus(request.focus)
        decision, engine, fallback = prepared or decide(graph, request, private)
        result = analyze(graph, cur, decision, request.deep or bool(DEEP.search(request.question)))
        return {**result, "engine": engine, "fallback": fallback}


@router.post("/query")
def query(request: RelRequest, response: Response, authorization: str = Header(default="")):
    private = access(response, authorization)
    prepared = None
    if request.mode == "auto" and not request.plan:
        graph = read(scan, private)
        try:
            prepared = decide(graph.focus(request.focus), request, private)
        except (Ambiguous, ValidationError) as exc:
            raise HTTPException(422, str(exc) if isinstance(exc, Ambiguous) else "请检查分组和时间范围") from exc
    return read(run, private, request, prepared)
