"""模型连接只从后端读取。每个体验单独声明默认值并构建本轮的请求。"""

import json
from os import getenv
from typing import Literal
from uuid import uuid4

import httpx
from pydantic import BaseModel, ConfigDict, Field, model_validator


class ContextLimitExceeded(Exception):
    """保留输出额度后，完整消息无法放进本次请求的预算。"""


class ModelConfig(BaseModel):
    model_config = ConfigDict(frozen=True, allow_inf_nan=False)
    endpoint: str
    headers: dict[str, str] = Field(repr=False, exclude=True)
    model: str
    reasoning_effort: Literal["provider", "low", "high", "max"]
    max_context_tokens: int = Field(gt=0)
    max_output_tokens: int = Field(gt=0)
    timeout: float = Field(gt=0)
    max_retries: int = Field(ge=0, le=2)

    @model_validator(mode="after")
    def check_budget(self):
        if self.max_output_tokens >= self.max_context_tokens:
            raise ValueError("上下文预算必须大于输出上限")
        return self

    def complete(self, messages: list[dict[str, str]]) -> httpx.Response:
        # 各兼容服务的分词器不同。按紧凑 JSON 的 UTF-8 字节数保守估算，不截断工具参数。
        encoded = json.dumps(messages, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        if len(encoded) + self.max_output_tokens > self.max_context_tokens:
            raise ContextLimitExceeded
        body = {"model": self.model, "messages": messages, "max_tokens": self.max_output_tokens}
        if self.reasoning_effort != "provider":
            body["reasoning_effort"] = self.reasoning_effort
        response = httpx.post(
            self.endpoint, headers=self.headers, json=body, trust_env=False,
            timeout=httpx.Timeout(min(self.timeout, 15), read=self.timeout),
        )
        response.raise_for_status()
        return response


def chat_endpoint(base: str) -> str | None:
    try:
        url = httpx.URL(base)
    except (httpx.InvalidURL, ValueError):
        return None
    local = url.host in {"localhost", "127.0.0.1", "::1"}
    if not url.host or not (url.scheme == "https" or (local and url.scheme == "http")):
        return None
    if url.userinfo or "?" in base or "#" in base:
        return None
    if url.port is not None and not 1 <= url.port <= 65535:
        return None
    return base if base.endswith("/chat/completions") else base + "/chat/completions"


def model_config(
    *, effort: Literal["low", "high", "max"], context_tokens: int, output_tokens: int,
    timeout: int, max_retries: int, go_timeout: int | None = None,
) -> ModelConfig | None:
    base = getenv("AGENT_BASE_URL", "").strip().rstrip("/")
    model = getenv("AGENT_MODEL", "").strip()
    token = getenv("AGENT_API_KEY", "").strip()
    endpoint = chat_endpoint(base)
    if not endpoint or not model or not token:
        return None
    if not token.isascii() or not token.isprintable() or " " in token:
        return None
    headers = {"Authorization": f"Bearer {token}"}
    if httpx.URL(endpoint).host == "opencode.ai":
        headers.update({"User-Agent": "blade-forge/1.0", "x-opencode-session": str(uuid4())})
    go = endpoint.startswith("https://opencode.ai/inference/go/")
    return ModelConfig(
        endpoint=endpoint, headers=headers, model=model,
        reasoning_effort=effort if go and model == "deepseek-v4.1-flash" else "provider",
        max_context_tokens=context_tokens, max_output_tokens=output_tokens,
        timeout=go_timeout if go and go_timeout is not None else timeout,
        max_retries=max_retries,
    )
