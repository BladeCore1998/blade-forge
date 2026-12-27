"""Agent 一次为全部学习方向选词，个人水平、错词与答案留在浏览器。"""

import json
from functools import cache
from threading import Lock
from time import monotonic
from typing import Literal

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .agent_config import ContextLimitExceeded, ModelConfig, model_config
from .resources import store


@cache
def public_terms() -> dict[str, str]:
    return store.backend_data("vocabulary_terms")


@cache
def pools() -> dict[str, list[str]]:
    return {key: terms.split() for key, terms in public_terms().items()}


PROMPT = """你是中国英语学习者的选词教练。为每个分组分别从本组挑选最值得先学的 5 个不同单词，按学习顺序排列。
travel 为旅行出行，daily 为日常口语，work 为职场沟通，study 为考试阅读。1 是基础，2 是进阶，3 是挑战。
基础优先高频实用表达，进阶重视常用搭配，挑战重视精准表达。尽量让所选词能串成同一个小场景。
每组再给一个能立刻执行的中文练习任务，把词放进该场景的具体对话或短文中，不要列举单词。
例如旅行组可以让学员向柜台确认时间和座位。避免泛泛建议，例如多读多记、反复练习。
只返回 JSON 对象，完整保留输入的 12 个键。每个值为 {"words":["英文原词",...],"tip":"中文建议"}。
原词必须来自对应列表，保留小写。建议不超过 50 字，使用纯中文和中文标点，不要装饰符号。"""


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    words: list[str] = Field(min_length=5, max_length=5)
    tip: str = Field(min_length=2, max_length=60, pattern=r"^[一-鿿，。！？、：；「」“”]+$")


class Plan(BaseModel):
    words: list[str]
    tip: str = ""


class Recommendations(BaseModel):
    source: Literal["builtin", "agent", "mixed"]
    plans: dict[str, Plan]
    fallback_reason: Literal["not_configured", "unavailable", "invalid_response"] | None = None


def vocabulary_config() -> ModelConfig | None:
    return model_config(
        effort="low", context_tokens=49152, output_tokens=4096, timeout=20, max_retries=0,
    )


def builtin(reason: Literal["not_configured", "unavailable", "invalid_response"]) -> Recommendations:
    return Recommendations(source="builtin", plans={k: Plan(words=v) for k, v in pools().items()}, fallback_reason=reason)


def generate() -> Recommendations:
    config = vocabulary_config()
    if not config:
        return builtin("not_configured")
    try:
        response = config.complete([
            {"role": "system", "content": PROMPT},
            # 词头以空格分隔，避免向模型逐条发送 5000 个 JSON 字符串。
            {"role": "user", "content": json.dumps(public_terms())},
        ])
    except (httpx.HTTPError, ContextLimitExceeded):
        return builtin("unavailable")

    try:
        content = response.json()["choices"][0]["message"]["content"]
        if not isinstance(content, str) or len(content) > 8192:
            return builtin("invalid_response")
        content = content.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        selections = json.loads(content)
    except (KeyError, IndexError, TypeError, ValueError, RecursionError):
        return builtin("invalid_response")
    if not isinstance(selections, dict):
        return builtin("invalid_response")
    # 一组建议不合格时仅替换该组，其他组仍可使用已通过校验的选词。
    plans = builtin("invalid_response").plans
    valid = 0
    for key, pool in pools().items():
        try:
            selection = Selection.model_validate(selections.get(key))
        except ValidationError:
            continue
        terms = selection.words
        if len(set(terms)) != 5 or not set(terms).issubset(pool):
            continue
        rest = [word for word in pool if word not in terms]
        plans[key] = Plan(words=terms + rest, tip=selection.tip)
        valid += 1
    if valid < len(pools()):
        return Recommendations(source="mixed" if valid else "builtin", plans=plans, fallback_reason="invalid_response")
    return Recommendations(source="agent", plans=plans)


class VocabularyFeed:
    """按进程复用公共推荐，避免并发请求重复调用模型。"""

    def __init__(self):
        self._lock = Lock()
        self._result: Recommendations | None = None
        self._retry_at = 0.0

    def get(self) -> Recommendations:
        with self._lock:
            if self._result is None or monotonic() >= self._retry_at:
                self._result = generate()
                self._retry_at = float("inf") if self._result.source == "agent" else monotonic() + 60
            return self._result
