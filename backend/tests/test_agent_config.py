import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from app.agent_config import ContextLimitExceeded
from app.ask_data.agent import ask_config
from app.light_chase import RecommendationFeed, light_chase_config

client = TestClient(main.app)
LIGHT = "/api/v1/light-chase/recommendations"
ASK = "/api/v1/ask"


@pytest.fixture
def requests(monkeypatch):
    monkeypatch.setattr(main, "light_chase_feed", RecommendationFeed())
    monkeypatch.setenv("AGENT_BASE_URL", "https://opencode.ai/inference/go/openai/v1")
    monkeypatch.setenv("AGENT_MODEL", "deepseek-v4.1-flash")
    monkeypatch.setenv("AGENT_API_KEY", "stub-key")
    sent = []

    def respond(self, request):
        sent.append(request)
        content = json.dumps({"tool": "clarify", "missing": "metric"})
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    return sent


def test_go_uses_separate_defaults_and_sessions(requests):
    assert client.get(ASK + "/catalog").json()["model"]
    assert not requests
    result = client.post(ASK, json={"question": "示例"}).json()
    assert result["engine"] == "model" and result["clarification"]
    # 模拟模型只返回问数工具，追光应独立执行校验和重试。
    assert client.get(LIGHT).json()["fallback_reason"] == "invalid_response"
    ask, route, retry = requests
    assert ask.headers["x-opencode-session"] != route.headers["x-opencode-session"]
    assert route.headers["x-opencode-session"] == retry.headers["x-opencode-session"]
    bodies = [json.loads(r.content) for r in requests]
    assert [(body["reasoning_effort"], body["max_tokens"]) for body in bodies] == [
        ("high", 8192), ("low", 4096), ("low", 4096),
    ]
    assert [r.extensions["timeout"]["read"] for r in requests] == [12, 60, 60]
    assert all("temperature" not in body and "top_p" not in body for body in bodies)


@pytest.mark.parametrize(("settings", "context", "output"), [
    (light_chase_config, 8192, 4096),
    (ask_config, 32768, 8192),
])
def test_budget_checked_before_sending_messages(requests, settings, context, output):
    config = settings()
    assert config.max_context_tokens == context
    assert config.max_output_tokens == output
    with pytest.raises(ContextLimitExceeded):
        config.complete([{"role": "user", "content": "测" * (context // 3)}])
    assert not requests


def test_both_features_use_the_shared_model(requests, monkeypatch):
    monkeypatch.setenv("AGENT_MODEL", "another-model")
    client.post(ASK, json={"question": "示例"})
    client.get(LIGHT)
    assert len(requests) == 3
    for request in requests:
        body = json.loads(request.content)
        assert body["model"] == "another-model"
        assert "reasoning_effort" not in body
        assert "temperature" not in body and "top_p" not in body
        assert "max_context_tokens" not in body and "timeout" not in body
