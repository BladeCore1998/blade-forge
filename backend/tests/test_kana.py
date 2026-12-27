import json
from concurrent.futures import Future, ThreadPoolExecutor
from threading import Event

import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.kana import CUES, EXAMPLES, SYLLABLES, lesson, supplement
from app.main import app

client = TestClient(app)
url = "/api/v1/kana/lessons/"
shi = {
    "sound": "读「し」时先让气流擦过舌面，听开头的摩擦声能否延长。",
    "memory": "シ 的长笔向右上挑，ツ 的长笔向左下撇。遮住字，分别画出起点。",
}


@pytest.fixture(autouse=True)
def settings(monkeypatch):
    lesson.cache_clear()
    monkeypatch.setenv("AGENT_BASE_URL", "https://agent.example.org/v1")
    monkeypatch.setenv("AGENT_MODEL", "teaching-demo")
    monkeypatch.setenv("AGENT_API_KEY", "test-secret")
    yield
    lesson.cache_clear()


def test_public_kana_only(monkeypatch):
    monkeypatch.delenv("AGENT_API_KEY")
    assert len(SYLLABLES) == len(set(SYLLABLES.values())) == 46
    assert client.get(url + "wo").status_code == 503
    assert client.get(url + "unknown").status_code == 404
    assert client.post(url + "a", json={"message": "你好"}).status_code == 405


def test_agent_uses_builtin_lesson_and_reuses_validated_explanation(monkeypatch):
    calls = []
    data = {**shi, "word": "しま", "meaning": "岛", "romaji": "shi", "partner": "ツ"}

    def respond(self, request):
        calls.append(request)
        content = "```json\n" + json.dumps(shi) + "\n```"
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    response = client.get(url + "shi", params={"message": "private-note"})
    assert response.json() == client.get(url + "shi").json() == data
    request, = calls
    body = json.loads(request.content)
    assert request.headers["authorization"] == "Bearer test-secret"
    assert "し" in body["messages"][-1]["content"] and "シ" in body["messages"][-1]["content"]
    assert "し・ま" in body["messages"][-1]["content"]
    assert "对比 シ 和 ツ" in body["messages"][-1]["content"]
    assert "private-note" not in str(body)
    assert "test-secret" not in response.text


def test_all_public_examples_include_target_and_another_letter():
    assert set(EXAMPLES) == set(CUES) == set(SYLLABLES.values())
    for hira, (word, meaning, partner) in EXAMPLES.items():
        assert hira in word and meaning
        other = chr(ord(partner) - 0x60) if partner >= "ァ" else partner
        assert other in EXAMPLES and other != hira


def test_simultaneous_requests_reuse_one_supplement(monkeypatch):
    calls = []

    def respond(self, request):
        calls.append(request)
        content = json.dumps({
            "sound": "用鼻音读最后的「ん」，手指再敲一下，检查是否多添了一个元音。",
            "memory": "ン 的长笔从左下挑起，ソ 从右上撇下。遮住后分别写出末笔。",
        })
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(supplement, ["n"] * 12))
    assert len(calls) == 1
    assert all(item == results[0] for item in results)


@pytest.mark.parametrize("content", [
    "", None, "{}", '{"sound":"这句话用来跟读。","memory":"<b>不要渲染标签</b>"}',
    '{"sound":"这句话用来跟读。","memory":"这是记忆提示。","debug":"无关内容"}',
])
def test_invalid_lessons_are_not_cached_or_returned(monkeypatch, content):
    def respond(self, request):
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    response = client.get(url + "shi")
    assert response.status_code == 502
    assert lesson.cache_info().currsize == 0


def test_all_supplements_use_server_owned_examples_and_match_the_requested_kana(monkeypatch):
    calls = []

    def respond(self, request):
        prompt = json.loads(request.content)["messages"][-1]["content"]
        hira = prompt.split("平假名 ")[1][0]
        word, _, partner = EXAMPLES[hira]
        letter = chr(ord(hira) + 0x60) if partner >= "ァ" else hira
        assert "・".join(word) in prompt
        assert CUES[hira] in prompt
        assert f"对比 {letter} 和 {partner}" in prompt
        calls.append(hira)
        content = json.dumps({
            "sound": f"读「{hira}」时轻敲桌面，听目标音是否占满一拍。",
            "memory": f"比较 {letter} 和 {partner} 的末笔，遮住字帖后重新写一遍，核对收笔方向。",
        })
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    for code, hira in SYLLABLES.items():
        result = supplement(code)
        assert (result.word, result.meaning, result.partner) == EXAMPLES[hira]
        assert result.romaji == code
        assert supplement(code) == result
    assert len(calls) == lesson.cache_info().currsize == 46


@pytest.mark.parametrize("invalid", [
    {"sound": "发「ち」时先抵住上颚，松开时检查有没有摩擦声。"},
    {"sound": "读「ま・し」时留意舌面的位置，听一听开头的摩擦声。"},
    {"sound": "发「し」时舌尖放松，舌面前部靠近硬腭。"},
    {"memory": "シ 和 ツ 都是常见的片假名，它们各有三笔。"},
    {"sound": "我们现在要学习的「し」非常有趣，希望你认真努力。"},
    {"memory": "ソ 从右上向左下撇，ン 从左下向右上挑。遮住字再写。"},
    {"memory": "观察 シ 的笔画转折和起点，然后遮住字帖重写一遍。"},
    {"memory": "シ 和 ツ 的笔顺图在 https://example.org 可以找到。"},
    {"memory": "シ 和 ツ 的笔画可以多练习。" * 10},
    {"sound": "练习「し」的发音时先把嘴角展开，再想象自己读到其他词。", "word": "うそ"},
])
def test_bad_teaching_is_not_cached_and_next_request_can_succeed(monkeypatch, invalid):
    replies = iter([{**shi, **invalid}, shi])

    def respond(self, request):
        content = json.dumps(next(replies))
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    assert client.get(url + "shi").status_code == 502
    assert lesson.cache_info().currsize == 0
    assert client.get(url + "shi").json()["word"] == "しま"
    assert lesson.cache_info().currsize == 1


def test_concurrent_failure_is_shared_without_blocking_next_retry(monkeypatch):
    waiting = Event()
    calls = []

    class TrackedFuture(Future):
        def result(self, timeout=None):
            waiting.set()
            return super().result(timeout=5)

    def respond(self, request):
        calls.append(request)
        if len(calls) == 1:
            assert waiting.wait(timeout=5)
            raise httpx.ReadTimeout("offline")
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(shi)}}]})

    monkeypatch.setattr("app.kana.Future", TrackedFuture)
    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", respond)
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = [pool.submit(supplement, "shi") for _ in range(2)]
        for task in tasks:
            with pytest.raises(HTTPException) as exc:
                task.result(timeout=8)
            assert exc.value.status_code == 502
    assert len(calls) == 1
    assert lesson.cache_info().currsize == 0
    assert supplement("shi").word == "しま"
    assert len(calls) == 2
