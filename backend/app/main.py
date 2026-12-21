from os import getenv
from sqlite3 import Error as SQLiteError

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, ValidationError

from .brief_demo import QUERIES, query_demo

app = FastAPI(title="Blade Forge", version="1.0.0", redoc_url=None)


class Site(BaseModel):
    tagline: str = Field(min_length=1)
    biography: str = Field(min_length=1)
    email: str = Field(pattern=r"^[^@\s?&#]+@[^@\s?&#]+$")


def public_site() -> Site:
    try:
        return Site(
            tagline=getenv("SITE_TAGLINE") or "构建连接新兴技术与真实业务的全栈产品。",
            biography=getenv("SITE_BIOGRAPHY") or (
                "系统架构设计师，计算机科学硕士。专注于 AI Agent Engineering、新兴技术与商业系统，"
                "持续构建能够被验证并投入真实使用的全栈产品。"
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


@app.get("/api/v1/brief/sql/{report}")
def brief_sql(report: str):
    if report not in QUERIES:
        raise HTTPException(status_code=404, detail="未知的简报示例查询")
    try:
        rows = query_demo(report)
    except SQLiteError as exc:
        raise HTTPException(status_code=503, detail="简报示例库查询失败") from exc
    return {"report": report, "sql": QUERIES[report], "rows": rows}
