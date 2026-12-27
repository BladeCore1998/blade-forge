from asyncio import create_task, to_thread
from contextlib import asynccontextmanager
from os import getenv
from sqlite3 import Error as SQLiteError

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field, ValidationError
from pymysql import MySQLError

from . import resources, workflow, workflow_store
from .ask_data.agent import Explore, ask_config, explore
from .ask_data.unified import AgentRequest, dispatch
from .ask_data.admin import router as ask_admin_router
from .ask_data.data import active_sources
from .ask_data.registry import bind_registry
from .ask_data.relations import router as relations_router
from .ask_data.query import catalog_for
from .ask_data.records import RecordRequest, read_records
from .bear import BearReply, Conversation, bear_config, converse
from .brief_demo import QUERIES, bookstore_snapshot, query_demo
from .check_services import InvalidSetting
from .kana import KanaLesson, supplement
from .light_chase import RecommendationFeed, Recommendations
from .migrations.runner import migrate_configured_mysql
from .vocabulary import Recommendations as VocabularyRecommendations, VocabularyFeed
from .vocabulary_pictures import PictureStore


@asynccontextmanager
async def lifespan(app: FastAPI):
    await to_thread(bookstore_snapshot)
    await to_thread(workflow_store.migrate)
    await to_thread(migrate_configured_mysql)
    warmup = create_task(to_thread(vocabulary_pictures.prepare)) if getenv("RUSTFS_BUCKET", "").strip() else None
    try:
        yield
    finally:
        if warmup:
            await warmup
        vocabulary_pictures.close()
        resources.store.close()


app = FastAPI(title="Blade Forge", version="1.0.0", redoc_url=None, lifespan=lifespan)
app.include_router(ask_admin_router)
app.include_router(resources.router)
app.include_router(relations_router)
ask_dependencies = [Depends(bind_registry)]
light_chase_feed = RecommendationFeed()
vocabulary_feed = VocabularyFeed()
vocabulary_pictures = PictureStore()


class Site(BaseModel):
    tagline: str = Field(min_length=1)
    biography: str = Field(min_length=1)
    email: str = Field(pattern=r"^[^@\s?&#]+@[^@\s?&#]+$")


def public_site() -> Site:
    try:
        return Site(
            tagline=getenv("SITE_TAGLINE") or "构建连接新兴技术与真实业务的全栈产品。",
            biography=getenv("SITE_BIOGRAPHY") or (
                "系统架构设计师，计算机硕士。专注于 AI 智能体的工程化应用，"
                "擅长业务系统的架构设计与全栈开发。"
            ),
            email=getenv("SITE_EMAIL") or "bladecore@foxmail.com",
        )
    except ValidationError as exc:
        raise HTTPException(status_code=503, detail="公开站点配置无效") from exc


@app.get("/api/v1/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/v1/ready")
def ready() -> dict[str, str]:
    public_site()
    return {"status": "ready"}


@app.get("/api/v1/site")
def site() -> Site:
    return public_site()


@app.get("/api/v1/light-chase/recommendations")
def light_chase() -> Recommendations:
    """一次获取云港三个出发时段的公共夜拍路线。"""
    return light_chase_feed.get()


@app.get("/api/v1/vocabulary/recommendations")
def vocabulary() -> VocabularyRecommendations:
    return vocabulary_feed.get()


@app.get("/api/v1/vocabulary/pictures/{name:path}", response_class=Response)
def vocabulary_picture(name: str) -> Response:
    return vocabulary_pictures.read(name)


@app.get("/api/v1/kana/lessons/{romaji}")
def kana_lesson(romaji: str) -> KanaLesson:
    return supplement(romaji)


@app.get("/api/v1/bear/status")
def bear_status() -> dict[str, bool]:
    return {"configured": bool(bear_config())}


@app.post("/api/v1/bear/chat", response_model_exclude_defaults=True)
def bear_chat(request: Conversation, response: Response) -> BearReply:
    response.headers["Cache-Control"] = "no-store"
    return converse(request)


@app.get("/api/v1/ask/catalog", dependencies=ask_dependencies)
def ask_catalog(response: Response):
    response.headers["Cache-Control"] = "no-store"
    datasets = {key: catalog_for(key) for key in active_sources.get()}
    return {**datasets["outdoor"], "datasets": datasets, "model": bool(ask_config()),
            "managed": getenv("ASK_REGISTRY") == "1" and getenv("ASK_TEST_FIXTURE") != "1"}


def read_ask_data(response: Response, operation, request):
    response.headers["Cache-Control"] = "no-store"
    try:
        return operation(request)
    except (SQLiteError, MySQLError, InvalidSetting, OSError) as exc:
        raise HTTPException(status_code=503, detail="问数数据库暂时不可用，请检查 MySQL 配置和示例表") from exc


@app.post("/api/v1/ask/records", dependencies=ask_dependencies)
def ask_records(request: RecordRequest, response: Response):
    return read_ask_data(response, read_records, request)


@app.post("/api/v1/ask/explore", dependencies=ask_dependencies)
def ask_explore(request: Explore, response: Response):
    return read_ask_data(response, explore, request)


@app.post("/api/v1/ask", dependencies=ask_dependencies)
def ask(request: AgentRequest, response: Response, authorization: str = Header(default="")):
    return read_ask_data(response, lambda q: dispatch(q, response, authorization), request)


@app.post("/api/v1/ask/analyze", dependencies=ask_dependencies)
def ask_analyze(request: AgentRequest, response: Response, authorization: str = Header(default="")):
    return read_ask_data(response, lambda q: dispatch(q, response, authorization, deep=True), request)


@app.get("/api/v1/workflow/catalog")
def workflow_catalog():
    return workflow.catalog()


@app.post("/api/v1/workflow/sessions")
def workflow_session(response: Response, request: workflow.SessionRequest | None = None):
    response.headers["Cache-Control"] = "no-store"
    return workflow.start_session(request)


@app.post("/api/v1/workflow/configs")
def workflow_config(request: workflow.ConfigRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return workflow.snapshot(request)


@app.post("/api/v1/workflow/snapshot")
def workflow_snapshot(request: workflow.SessionRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return workflow.snapshot(request)


@app.post("/api/v1/workflow/runs")
def workflow_run(request: workflow.RunRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return workflow.snapshot(request)


@app.post("/api/v1/workflow/decisions")
def workflow_decision(request: workflow.DecisionRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return workflow.snapshot(request)


@app.post("/api/v1/workflow/receipts")
def workflow_receipt(request: workflow.ReceiptRequest, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return workflow.snapshot(request)


@app.get("/api/v1/brief/sql/{report}")
def brief_sql(report: str):
    if report not in QUERIES:
        raise HTTPException(status_code=404, detail="未知的简报示例查询")
    try:
        rows = query_demo(report)
    except SQLiteError as exc:
        raise HTTPException(status_code=503, detail="简报示例库查询失败") from exc
    return {"report": report, "sql": QUERIES[report], "rows": rows}
