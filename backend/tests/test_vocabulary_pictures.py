from io import BytesIO
from unittest.mock import patch

import pytest
from botocore.exceptions import ClientError, ReadTimeoutError
from fastapi.testclient import TestClient
from PIL import Image

from app import main, vocabulary_pictures

client = TestClient(main.app)
URL = "/api/v1/vocabulary/pictures/"


@pytest.fixture
def storage(monkeypatch):
    monkeypatch.setenv("RUSTFS_ENDPOINT", "https://storage.test")
    monkeypatch.setenv("RUSTFS_BUCKET", "private-bucket")
    store = vocabulary_pictures.PictureStore()
    monkeypatch.setattr(main, "vocabulary_pictures", store)
    with patch("app.vocabulary_pictures.rustfs_client") as connect:
        yield connect.return_value
        store.close()


@pytest.mark.parametrize("name", ["travel.webp", "life.webp", "objects/1f34e.webp", "objects/1f43b-200d-2744-fe0f.webp"])
def test_read_public_picture(storage, name):
    data = b"RIFF\x04\x00\x00\x00WEBP"
    stream = BytesIO(data)
    storage.get_object.return_value = {"Body": stream}
    response = client.get(URL + name, params={"bucket": "other", "key": "other"})
    storage.get_object.assert_called_once_with(Bucket="private-bucket", Key="vocabulary/pictures/v1/" + name)
    assert response.status_code == 200 and response.content == data and stream.closed
    assert response.headers["content-type"] == "image/webp"
    assert response.headers["x-content-type-options"] == "nosniff"


@pytest.mark.parametrize("name", [
    "other.webp", "objects/%2e%2e%2fsecret", "objects/1f34e.svg", "objects/a/b.webp",
    "card/scenes/32.webp", "thumb/scenes/01.webp", "card/travel.webp", "original/objects/1f34e.webp",
])
def test_unrelated_objects_are_not_read(storage, name):
    assert client.get(URL + name).status_code == 404
    storage.get_object.assert_not_called()


@pytest.mark.parametrize(("error", "status"), [
    (ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject"), 404),
    (ClientError({"Error": {"Code": "AccessDenied"}}, "GetObject"), 503),
    (ReadTimeoutError(endpoint_url="private-endpoint"), 503),
])
def test_storage_error_is_redacted(storage, error, status):
    storage.get_object.side_effect = error
    response = client.get(URL + "travel.webp")
    assert response.status_code == status
    assert "private" not in response.text


def test_unconfigured_storage_does_not_affect_site(storage, monkeypatch):
    monkeypatch.delenv("RUSTFS_BUCKET")
    assert client.get(URL + "travel.webp").status_code == 503
    storage.get_object.assert_not_called()
    assert client.get("/api/v1/ready").status_code == 200


def test_prepare_does_not_read_from_rustfs(storage):
    main.vocabulary_pictures.prepare()
    assert not storage.mock_calls


@pytest.mark.parametrize("data", [b"not an image", b"RIFF0000WEBP" + bytes(vocabulary_pictures.MAX_BYTES)])
def test_bad_object_is_rejected(storage, data):
    stream = BytesIO(data)
    storage.get_object.return_value = {"Body": stream}
    assert client.get(URL + "travel.webp").status_code == 502
    assert stream.closed


def webp(image):
    buf = BytesIO()
    image.save(buf, "WEBP", lossless=True)
    return buf.getvalue()


def test_scene_crop_and_cache(storage):
    atlas = Image.new("RGB", (1254, 1254), "blue")
    atlas.paste("red", (313, 313, 627, 627))
    data = webp(atlas)
    storage.get_object.side_effect = lambda **kwargs: {"Body": BytesIO(data)}
    for name, width, dominant in [("card/scenes/5", 309, 0), ("thumb/scenes/5", 72, 0),
                                  ("thumb/scenes/0", 72, 2)]:
        response = client.get(URL + name + ".webp")
        assert response.status_code == 200
        with Image.open(BytesIO(response.content)) as tile:
            assert tile.size == (width, width) and tile.format == "WEBP"
            assert tile.getpixel((width // 2, width // 2))[dominant] > 240
    storage.get_object.assert_called_once_with(Bucket="private-bucket", Key="vocabulary/pictures/v1/travel.webp")
    assert client.get(URL + "card/scenes/21.webp").status_code == 200
    assert storage.get_object.call_args.kwargs["Key"] == "vocabulary/pictures/v1/life.webp"


def test_thumbnail_reuses_smaller_file_and_preserves_transparency(storage):
    image = Image.new("RGBA", (256, 256))
    image.paste("red", (70, 70, 180, 180))
    data = webp(image)
    storage.get_object.return_value = {"Body": BytesIO(data)}
    for _ in range(2):
        response = client.get(URL + "thumb/objects/1f34e.webp")
        assert response.status_code == 200 and len(response.content) <= len(data)
        with Image.open(BytesIO(response.content)) as thumb:
            assert thumb.getpixel((0, 0))[3] == 0
    storage.get_object.assert_called_once_with(Bucket="private-bucket", Key="vocabulary/pictures/v1/objects/1f34e.webp")


def test_unreadable_variant_does_not_poison_cache(storage):
    good = webp(Image.new("RGB", (256, 256), "red"))
    storage.get_object.side_effect = [{"Body": BytesIO(data)} for data in [b"RIFF0000WEBP", good]]
    assert client.get(URL + "card/objects/1f34e.webp").status_code == 502
    assert client.get(URL + "card/objects/1f34e.webp").status_code == 200
