import json
import os

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main, vocabulary

client = TestClient(main.app)
URL = "/api/v1/vocabulary/recommendations"


@pytest.fixture(autouse=True)
def model(monkeypatch):
    if not os.getenv("RUSTFS_BUCKET"):
        groups = [f"{goal}-{level}" for goal in ("travel", "daily", "study", "work") for level in range(1, 4)]
        # 仍覆盖 5000 个不同词头，完整消息需在推荐模型的输入预算内。
        terms = {key: " ".join(f"w{n}" for n in range(i, 5000, 12)) for i, key in enumerate(groups)}
        monkeypatch.setattr(vocabulary, "public_terms", lambda: terms)
        vocabulary.pools.cache_clear()
    monkeypatch.setattr(main, "vocabulary_feed", vocabulary.VocabularyFeed())
    monkeypatch.setenv("AGENT_BASE_URL", "https://model.example.org/v1")
    monkeypatch.setenv("AGENT_API_KEY", "secret-key")
    monkeypatch.setenv("AGENT_MODEL", "test-model")
    calls = []
    selections = {
        key: {"words": pool[-5:], "tip": "用这组词练习情景对话。"}
        for key, pool in vocabulary.pools().items()
    }

    def respond(self, request):
        calls.append(request)
        content = "```json\n" + json.dumps(selections, ensure_ascii=False) + "\n```"
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    yield calls, selections
    vocabulary.pools.cache_clear()


def test_offline_vocabulary(monkeypatch, model):
    monkeypatch.delenv("AGENT_API_KEY")
    data = client.get(URL).json()
    assert data["source"] == "builtin" and data["fallback_reason"] == "not_configured"
    assert {k: plan["words"] for k, plan in data["plans"].items()} == vocabulary.pools()
    assert client.post(URL, json={"answers": ["private"]}).status_code == 405
    assert not model[0]


def test_agent_picks_only_from_public_words_once(model):
    calls, selections = model
    response = client.get(URL, params={"goal": "private-selection"}, headers={"Cookie": "private-cookie"})
    data = response.json()
    assert data["source"] == "agent" and len(data["plans"]) == 12
    for key, plan in data["plans"].items():
        assert plan["words"][:5] == selections[key]["words"]
        assert sorted(plan["words"]) == sorted(vocabulary.pools()[key])
        assert plan["tip"] == selections[key]["tip"]
    assert client.get(URL).json() == data
    request, = calls
    assert "cookie" not in request.headers and "private-" not in request.content.decode()
    terms = json.loads(json.loads(request.content)["messages"][1]["content"])
    assert {key: words.split() for key, words in terms.items()} == vocabulary.pools()
    assert len({word for words in terms.values() for word in words.split()}) == 5000
    assert "secret-key" not in response.text
    assert request.headers["authorization"] == "Bearer secret-key"


@pytest.mark.parametrize("failure", ["missing", "duplicate", "foreign", "tip"])
def test_invalid_agent_plan_falls_back_and_recovers(model, failure, monkeypatch):
    calls, selections = model
    good = selections["work-2"].copy()
    if failure == "missing":
        del selections["work-2"]
    elif failure == "duplicate":
        selections["work-2"]["words"] = [good["words"][0]] * 5
    elif failure == "foreign":
        selections["work-2"]["words"] = selections["travel-1"]["words"]
    else:
        selections["work-2"]["tip"] = "secret-key"
    result = client.get(URL)
    data = result.json()
    assert data["source"] == "mixed" and data["fallback_reason"] == "invalid_response"
    assert data["plans"]["work-2"] == {"words": vocabulary.pools()["work-2"], "tip": ""}
    assert data["plans"]["travel-1"]["words"][:5] == selections["travel-1"]["words"]
    assert "secret-key" not in result.text
    selections["work-2"] = good
    assert client.get(URL).json() == data
    now = vocabulary.monotonic()
    monkeypatch.setattr(vocabulary, "monotonic", lambda: now + 61)
    assert client.get(URL).json()["source"] == "agent"
    assert len(calls) == 2


def test_empty_or_unknown_groups_never_reach_learners(model):
    _, selections = model
    selections.clear()
    selections["unknown"] = {"tip": "secret-key", "words": ["invalid"]}
    result = client.get(URL)
    assert result.json()["source"] == "builtin" and "secret-key" not in result.text
    assert set(result.json()["plans"]) == set(vocabulary.pools())


def test_timeout_does_not_block_learning(monkeypatch):
    def timeout(self, request):
        raise httpx.ReadTimeout("secret-key")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", timeout)
    result = client.get(URL)
    assert result.json()["fallback_reason"] == "unavailable"
    assert "secret-key" not in result.text
