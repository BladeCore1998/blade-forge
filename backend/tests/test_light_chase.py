import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from app.light_chase import RecommendationFeed

client = TestClient(main.app)
URL = "/api/v1/light-chase/recommendations"


@pytest.fixture(autouse=True)
def clean_settings(monkeypatch):
    monkeypatch.setattr(main, "light_chase_feed", RecommendationFeed())
    for key in ("AGENT_BASE_URL", "AGENT_MODEL", "AGENT_API_KEY"):
        monkeypatch.delenv(key, raising=False)


def test_without_credentials_all_departures_have_builtin_routes():
    result = client.get(URL)
    assert result.status_code == 200
    data = result.json()
    assert data["source"] == "builtin"
    assert data["fallback_reason"] == "not_configured"
    assert data["sunset"] == "18:30"
    assert data["deadline"] == "19:00"
    assert {
        route["departure"]: [(s["name"], s["time"]) for s in route["stops"]]
        for route in data["routes"]
    } == {
        "18:00": [("西堤灯塔", "18:12"), ("临江大桥", "18:35"), ("渔港夜市", "18:50")],
        "18:20": [("轮渡码头", "18:24"), ("临江大桥", "18:37"), ("渔港夜市", "18:52")],
        "18:40": [("轮渡码头", "18:44"), ("渔港夜市", "18:54")],
    }
    assert client.post(URL, json={"prompt": "私人输入"}).status_code == 405


@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setenv("AGENT_BASE_URL", "https://model.example.org/api/v1/")
    monkeypatch.setenv("AGENT_MODEL", "local-demo")
    monkeypatch.setenv("AGENT_API_KEY", "test-token")
    calls = []
    replies = []

    def respond(self, request):
        calls.append(request)
        reply = replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    return calls, replies


def completion(**changes):
    choices = {
        "18:00": {"shots": ["light", "bridge", "terrace"], "reason": "在平台收尾，拍到城市全景。"},
        "18:20": {"shots": ["ferry", "bridge", "market"], "reason": "抓住最后六分钟日落。"},
        "18:40": {"shots": ["pier", "terrace"], "reason": "先拍倒影，再拍全景。"},
    }
    choices.update(changes)
    return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(choices)}}]})


def test_configured_agent_only_receives_the_public_scene(provider):
    calls, replies = provider
    replies.append(completion())
    result = client.get(URL, params={"prompt": "private-text"}, headers={"Cookie": "private-cookie"})
    assert result.status_code == 200
    data = result.json()
    assert data["source"] == "agent"
    assert data["fallback_reason"] is None
    assert data["routes"][0]["stops"][-1]["name"] == "观海平台"
    assert data["routes"][0]["finish"] == "18:55"
    assert data["routes"][0]["reason"] == "在平台收尾，拍到城市全景。"
    request, = calls
    assert request.method == "POST"
    assert str(request.url) == "https://model.example.org/api/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer test-token"
    assert "x-opencode-session" not in request.headers
    assert request.extensions["timeout"]["read"] == 15
    assert "cookie" not in request.headers
    message = json.loads(request.content)
    assert message["model"] == "local-demo"
    assert "西堤灯塔" in str(message["messages"])
    assert "private-text" not in str(message)
    assert "test-token" not in str(message) + result.text + client.get("/api/v1/site").text


def test_agent_replans_once_when_it_cannot_reach_a_shot_in_time(provider):
    calls, replies = provider
    replies.extend([
        completion(**{"18:20": {"shots": ["light", "bridge"], "reason": "去灯塔。"}}),
        completion(),
    ])
    data = client.get(URL).json()
    assert data["source"] == "agent"
    assert data["routes"][1]["stops"][0]["id"] == "ferry"
    feedback = json.loads(calls[1].content)["messages"][-1]["content"]
    assert "18:20" in feedback and "light" in feedback


def test_opencode_go_keeps_one_session_per_planning_run(provider, monkeypatch):
    calls, replies = provider
    monkeypatch.setenv("AGENT_BASE_URL", "https://opencode.ai/inference/go/openai/v1")
    monkeypatch.setenv("AGENT_MODEL", "deepseek-v4.1-flash")
    replies.extend([
        completion(**{"18:40": {"shots": ["light", "bridge"], "reason": "来不及拍摄"}}),
        completion(),
        completion(),
    ])
    assert client.get(URL).json()["source"] == "agent"
    assert RecommendationFeed().get().source == "agent"
    first, retry, new = calls
    assert str(first.url) == "https://opencode.ai/inference/go/openai/v1/chat/completions"
    assert json.loads(first.content)["model"] == "deepseek-v4.1-flash"
    assert first.extensions["timeout"]["read"] == 60
    assert first.extensions["timeout"]["connect"] == 15
    assert "blade-forge" in first.headers["user-agent"]
    session = first.headers["x-opencode-session"]
    assert session and retry.headers["x-opencode-session"] == session
    assert new.headers["x-opencode-session"] != session


@pytest.mark.parametrize(("failure", "reason"), [
    (httpx.Response(401, text="test-token supplied"), "auth_failed"),
    (httpx.Response(429), "rate_limited"),
    (httpx.Response(503), "unavailable"),
    (httpx.ReadTimeout("test-token"), "timeout"),
    (httpx.ConnectError("test-token"), "unavailable"),
    (httpx.Response(200, text="not JSON"), "invalid_response"),
    (httpx.Response(200, json={"choices": []}), "invalid_response"),
    (httpx.Response(200, json={"choices": [{"message": {"content": None}}]}), "invalid_response"),
    (completion(**{"18:00": {"shots": ["light", "bridge"], "reason": "test-token"}}), "invalid_response"),
])
def test_provider_errors_keep_routes_available_without_disclosing_credentials(provider, failure, reason):
    calls, replies = provider
    replies.append(failure)
    result = client.get(URL)
    assert len(calls) == 1
    assert result.status_code == 200
    assert "test-token" not in result.text
    assert result.json()["source"] == "builtin"
    assert result.json()["fallback_reason"] == reason
    assert len(result.json()["routes"]) == 3
    assert client.get("/api/v1/ready").status_code == 200


def test_two_unusable_proposals_stop_the_agent(provider):
    calls, replies = provider
    replies.extend([
        completion(**{"18:00": {"shots": ["light", "unknown"], "reason": "不在机位表"}}),
        completion(**{"18:20": {"shots": ["bridge", "bridge"], "reason": "重复机位"}}),
    ])
    result = client.get(URL).json()
    assert len(calls) == 2
    assert result["source"] == "builtin" and result["fallback_reason"] == "invalid_response"


@pytest.mark.parametrize(("key", "value"), [
    ("AGENT_API_KEY", "  "),
    ("AGENT_MODEL", ""),
    ("AGENT_BASE_URL", "http://insecure.example.org/v1"),
    ("AGENT_BASE_URL", "https://name:password@provider.example.org/v1"),
    ("AGENT_BASE_URL", "https://provider.example.org/v1?token=example"),
    ("AGENT_BASE_URL", "https://localhost:99999/v1"),
    ("AGENT_API_KEY", "wrong\nheader"),
])
def test_partial_or_invalid_configuration_never_connects(provider, monkeypatch, key, value):
    calls, _ = provider
    monkeypatch.setenv(key, value)
    result = client.get(URL)
    assert result.json()["fallback_reason"] == "invalid_config"
    assert not calls
    assert client.get("/api/v1/ready").status_code == 200


def test_local_model_server_with_full_endpoint(provider, monkeypatch):
    calls, replies = provider
    endpoint = "http://127.0.0.1:8787/v1/chat/completions"
    monkeypatch.setenv("AGENT_BASE_URL", endpoint)
    replies.append(completion())
    assert client.get(URL).json()["source"] == "agent"
    assert str(calls[0].url) == endpoint


@pytest.mark.parametrize("success", [True, False])
def test_repeated_visits_do_not_spend_more_tokens(provider, success):
    calls, replies = provider
    replies.append(completion() if success else httpx.Response(429))
    first = client.get(URL)
    assert first.json()["source"] == ("agent" if success else "builtin")
    assert client.get(URL).json() == first.json()
    assert len(calls) == 1


def test_compatible_model_can_wrap_json_in_a_code_block(provider):
    calls, replies = provider
    response = completion().json()
    message = response["choices"][0]["message"]
    message["content"] = "```json\n" + message["content"] + "\n```"
    replies.append(httpx.Response(200, json=response))
    assert client.get(URL).json()["source"] == "agent"
    assert len(calls) == 1
