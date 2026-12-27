from hashlib import sha256
from io import BytesIO
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from app import main, resources

client = TestClient(main.app)
sample = b"sample content"
url = "/kana/example.mp3"


@pytest.fixture
def bucket(monkeypatch):
    storage = resources.ResourceStore()
    obj = Mock()
    obj.get_object.side_effect = lambda **kw: {"Body": BytesIO(sample)}
    monkeypatch.setattr(resources, "store", storage)
    monkeypatch.setenv("RUSTFS_BUCKET", "test-bucket")
    storage._client = obj
    meta = {"sha256": sha256(sample).hexdigest(), "mime": "audio/mpeg", "bytes": len(sample)}
    storage._index = {"public" + url: meta, "data/backend/app/example.json": meta}
    return obj


def test_metadata_then_range_then_cache(bucket):
    head = client.head(url)
    assert head.status_code == 200 and not head.content
    assert int(head.headers["content-length"]) == len(sample)
    assert head.headers["content-type"] == "audio/mpeg"
    bucket.get_object.assert_not_called()
    response = client.get(url, headers={"Range": "bytes=2-6"})
    assert response.status_code == 206 and response.content == sample[2:7]
    assert response.headers["content-range"] == f"bytes 2-6/{len(sample)}"
    assert client.get(url, headers={"Range": "bytes=-3"}).content == sample[-3:]
    assert client.get(url, headers={"Range": "bytes=4-"}).content == sample[4:]
    assert client.get(url, headers={"Range": "bytes=4-", "If-Range": "old"}).content == sample
    assert client.get(url, headers={"If-None-Match": head.headers["etag"]}).status_code == 304
    bucket.get_object.assert_called_once_with(Bucket="test-bucket", Key=resources.PREFIX + "public" + url)


@pytest.mark.parametrize("partial", [False, True])
def test_large_asset_is_sent_in_bounded_chunks(bucket, partial):
    data = bytes(range(256)) * 1024
    bucket.get_object.side_effect = lambda **kw: {"Body": BytesIO(data)}
    resources.store._index["public" + url].update(bytes=len(data), sha256=sha256(data).hexdigest())
    sizes = []

    async def capture(scope, receive, send):
        async def record(message):
            if message["type"] == "http.response.body":
                sizes.append(len(message["body"]))
            await send(message)
        await main.app(scope, receive, record)

    headers = {"Range": "bytes=7-190000"} if partial else {}
    response = TestClient(capture).get(url, headers=headers)
    expected = data[7:190001] if partial else data
    assert response.status_code == (206 if partial else 200)
    assert response.content == expected
    assert int(response.headers["content-length"]) == len(expected)
    assert max(sizes) <= 64 * 1024


@pytest.mark.parametrize("header", ["bytes=50-60", "bytes=4-1", "bytes=-0", "bytes=0-2,5-6", "bytes=-"])
def test_invalid_range(bucket, header):
    response = client.get(url, headers={"Range": header})
    assert response.status_code == 416 and response.headers["content-range"] == f"bytes */{len(sample)}"
    bucket.get_object.assert_not_called()


def test_private_assets_are_not_published(bucket):
    for path in ("/resources/example.json", "/resources/manifest.json", "/studios/.env", "/kana/not-listed.mp3"):
        assert client.get(path).status_code == 404
    assert client.post(url).status_code == 405
    bucket.get_object.assert_not_called()


def test_corrupt_content_and_invalid_index_are_not_cached(bucket):
    bucket.get_object.side_effect = [{"Body": BytesIO(b"bad")}, {"Body": BytesIO(sample)}, {"Body": BytesIO(b"{}")}]
    assert client.get(url).status_code == 502
    assert client.get(url).content == sample
    resources.store._index = None
    assert client.get(url).status_code == 502


def test_storage_failure_leaves_site_data_available(monkeypatch):
    monkeypatch.setattr(resources, "store", resources.ResourceStore())
    monkeypatch.delenv("RUSTFS_BUCKET", raising=False)
    assert client.get(url).status_code == 503
    assert client.get("/api/v1/site").status_code == 200
