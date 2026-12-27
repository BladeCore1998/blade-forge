"""追光计划。虚构的云港，时间均为从 18:00 起算的分钟数。"""

import json
from dataclasses import asdict, dataclass
from os import getenv
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError

from .agent_config import ContextLimitExceeded, ModelConfig, model_config


@dataclass(frozen=True)
class Shot:
    name: str
    subject: str
    start: int
    end: int
    duration: int
    walk_from: dict[str, int]


SHOTS = {
    "light": Shot("西堤灯塔", "逆光剪影", 12, 30, 18, {"origin": 12}),
    "ferry": Shot("轮渡码头", "落日归帆", 24, 30, 6, {"origin": 4}),
    "bridge": Shot("临江大桥", "蓝调桥灯", 35, 45, 8, {"origin": 9, "light": 5, "ferry": 7}),
    "pier": Shot("轮渡码头", "水面倒影", 44, 51, 4, {"origin": 4, "bridge": 4}),
    "market": Shot("渔港夜市", "灯火人像", 50, 60, 6, {"bridge": 7, "pier": 6}),
    "terrace": Shot("观海平台", "城市全景", 48, 60, 6, {"bridge": 6, "pier": 5}),
}


class Stop(BaseModel):
    id: str
    name: str
    subject: str
    time: str
    walk_minutes: int


class Route(BaseModel):
    departure: str
    finish: str
    stops: list[Stop]
    reason: str


class Recommendations(BaseModel):
    scene: str = "云港（模拟）"
    sunset: str = "18:30"
    deadline: str = "19:00"
    source: Literal["builtin", "agent"]
    fallback_reason: str | None = None
    routes: list[Route]


def clock(minutes: int) -> str:
    return f"{18 + minutes // 60:02}:{minutes % 60:02}"


class ScheduleError(ValueError):
    """只包含本地生成的校验反馈，可交给模型重新规划。"""


def schedule(departure: int, shots: list[str], reason: str) -> Route:
    now, previous = departure, "origin"
    stops = []
    for key in shots:
        if key not in SHOTS:
            raise ScheduleError(f"{clock(departure)} 包含未知机位。")
        shot = SHOTS[key]
        if previous not in shot.walk_from:
            raise ScheduleError(f"{clock(departure)} 不能从 {previous} 走到 {key}。")
        walk = shot.walk_from[previous]
        start = max(now + walk, shot.start)
        now = start + shot.duration
        if now > shot.end:
            raise ScheduleError(
                f"{clock(departure)} 出发，{key} 拍完已是 {clock(now)}，超过 {clock(shot.end)}。"
            )
        stops.append(Stop(
            id=key, name=shot.name, subject=shot.subject, time=clock(start), walk_minutes=walk,
        ))
        previous = key
    return Route(departure=clock(departure), finish=clock(now), stops=stops, reason=reason)


def builtin(reason: str) -> Recommendations:
    return Recommendations(source="builtin", fallback_reason=reason, routes=[
        schedule(0, ["light", "bridge", "market"], "先到灯塔拍日落，再赶大桥亮灯和夜市人像。"),
        schedule(20, ["ferry", "bridge", "market"], "到灯塔时已过日落，改走四分钟到码头拍归帆。"),
        schedule(40, ["pier", "market"], "大桥的蓝调时段即将结束，改拍码头倒影和夜市灯火。"),
    ])


DEPARTURES = (0, 20, 40)
INSTRUCTIONS = """你是云港夜拍路线规划师。为 18:00、18:20、18:40 三种出发时间分别规划行程。
时间为从 18:00 起算的分钟，日落为 30，最晚在 60 拍完。每条路线拍摄 2 至 3 个不同题材。
从 origin 出发，walk_from 只列出允许的上一站及步行分钟数。到早了可等到 start，
拍摄 duration 分钟，结束时间不晚于 end。优先赶日落、蓝调和夜景，兼顾题材多样、少走少等。
仅返回 JSON 对象，键为三个出发时间（HH:MM），值为 {"shots":["机位编号", ...],"reason":"简短中文推荐理由"}。
shots 使用下方机位表的英文键，按拍摄顺序排列。理由不超过 120 字，不编造实时天气。"""


class Proposal(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    shots: list[str] = Field(min_length=2, max_length=3)
    reason: str = Field(min_length=1, max_length=120)


PROPOSALS = TypeAdapter(dict[str, Proposal])


def validate_routes(content: str) -> list[Route]:
    lines = content.strip().splitlines()
    if len(lines) >= 3 and lines[0].lower() in ("```json", "```") and lines[-1] == "```":
        content = "\n".join(lines[1:-1])
    try:
        proposals = PROPOSALS.validate_json(content)
    except ValidationError:
        raise ScheduleError("按要求仅输出 JSON，每条路线应有 2 至 3 个机位和简短理由。") from None
    if set(proposals) != {clock(start) for start in DEPARTURES}:
        raise ScheduleError("请完整给出 18:00、18:20 和 18:40 三条路线。")
    routes = []
    for start in DEPARTURES:
        proposal = proposals[clock(start)]
        routes.append(schedule(start, proposal.shots, proposal.reason))
    return routes


def light_chase_config() -> ModelConfig | None:
    return model_config(
        effort="low", context_tokens=8192, output_tokens=4096,
        timeout=15, go_timeout=60, max_retries=1,
    )


def generate_recommendations() -> Recommendations:
    config = light_chase_config()
    if not config:
        keys = ("AGENT_BASE_URL", "AGENT_MODEL", "AGENT_API_KEY")
        return builtin("invalid_config" if any(getenv(key, "").strip() for key in keys) else "not_configured")
    token = getenv("AGENT_API_KEY", "").strip()
    catalog = {key: asdict(shot) for key, shot in SHOTS.items()}
    messages = [
        {"role": "system", "content": INSTRUCTIONS},
        {"role": "user", "content": json.dumps(catalog, ensure_ascii=False)},
    ]
    for attempt in range(config.max_retries + 1):
        try:
            response = config.complete(messages)
        except ContextLimitExceeded:
            return builtin("context_limit")
        except httpx.TimeoutException:
            return builtin("timeout")
        except httpx.HTTPStatusError as exc:
            reason = {401: "auth_failed", 403: "auth_failed", 429: "rate_limited"}
            return builtin(reason.get(exc.response.status_code, "unavailable"))
        except httpx.HTTPError:
            return builtin("unavailable")

        try:
            content = response.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError, ValueError, RecursionError):
            return builtin("invalid_response")
        if not isinstance(content, str) or not content.strip() or len(content) > 4096:
            return builtin("invalid_response")
        try:
            routes = validate_routes(content)
        except ScheduleError as exc:
            if attempt == config.max_retries:
                return builtin("invalid_response")
            messages[-1]["content"] += f"\n上次规划未通过校验：{exc}请重新规划全部路线。"
            continue
        if any(token in route.reason for route in routes):
            return builtin("invalid_response")
        return Recommendations(source="agent", routes=routes)
    return builtin("invalid_response")


class RecommendationFeed:
    """同一进程共享一份公开场景。生成失败时等待一分钟再尝试。"""

    def __init__(self):
        self._lock = Lock()
        self._result: Recommendations | None = None
        self._retry_at = 0.0

    def get(self) -> Recommendations:
        with self._lock:
            if self._result is None or monotonic() >= self._retry_at:
                self._result = generate_recommendations()
                self._retry_at = float("inf") if self._result.source == "agent" else monotonic() + 60
            return self._result
