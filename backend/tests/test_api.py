from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_readiness():
    assert client.get("/api/v1/health").json() == {"status": "ok"}
    assert client.get("/api/v1/ready").json() == {"status": "ready"}


def test_public_data_only(monkeypatch):
    monkeypatch.setenv("SITE_TAGLINE", "公开简介")
    monkeypatch.setenv("SITE_EMAIL", "lab@example.org")
    monkeypatch.setenv("SITE_BIOGRAPHY", "关于作者")
    assert client.get("/api/v1/site").json() == {
        "tagline": "公开简介",
        "email": "lab@example.org",
        "biography": "关于作者",
    }
    assert client.post("/api/v1/site", json={}).status_code == 405


def test_invalid_config_fails_readiness_but_not_liveness(monkeypatch):
    monkeypatch.setenv("SITE_EMAIL", "invalid")
    assert client.get("/api/v1/ready").status_code == 503
    assert client.get("/api/v1/site").status_code == 503
    assert client.get("/api/v1/health").status_code == 200
