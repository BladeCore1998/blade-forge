"""用签名请求读取项目自带素材，公开路径只匹配已校验的发布清单。"""

import json
import re
from contextlib import closing
from functools import lru_cache
from hashlib import sha256
from threading import Lock

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import StreamingResponse

from .check_services import InvalidSetting, required, rustfs_client

PREFIX = "blade-forge/resources/v1/"
CHUNK_SIZE = 64 * 1024
MANIFEST_SHA256 = "5d7e40c49ed65b3351d15d3c0fc1a2d2fe6f3e5018df79aa4555c11c1aabff47"
ROOT_FILES = ("beian-icon.png", "eclipse-day.webp", "eclipse.webp", "favicon.svg", "forge.glb", "forge.png")


class ResourceStore:
    def __init__(self):
        self._client = None
        self._connection = Lock()
        self._index_lock = Lock()
        self._index = None
        self._locks = [Lock() for _ in range(32)]
        # 进程内复用媒体，避免同一素材的多次播放和并发请求重复读取对象存储。
        self._cached = lru_cache(maxsize=24)(self._read)

    def close(self):
        self._cached.cache_clear()
        self._index = None
        with self._connection:
            if self._client is not None:
                self._client.close()
                self._client = None

    def _fetch(self, key: str, limit: int, checksum: str) -> bytes:
        try:
            bucket = required("RUSTFS_BUCKET").strip()
            with self._connection:
                if self._client is None:
                    self._client = rustfs_client(required("RUSTFS_ENDPOINT").strip(), read_timeout=30)
                client = self._client
            obj = client.get_object(Bucket=bucket, Key=PREFIX + key)
            with closing(obj["Body"]) as body:
                data = body.read(limit + 1)
        except (InvalidSetting, BotoCoreError, ClientError, OSError):
            raise HTTPException(503, "项目资源暂不可用") from None
        if len(data) > limit or sha256(data).hexdigest() != checksum:
            raise HTTPException(502, "项目资源校验失败")
        return data

    def entry(self, key: str) -> dict:
        with self._index_lock:
            if self._index is None:
                raw = self._fetch("manifest.json", 128 * 1024, MANIFEST_SHA256)
                self._index = json.loads(raw)["resources"]
        if key not in self._index:
            raise HTTPException(404, "资源不存在")
        return self._index[key]

    def _read(self, key: str) -> bytes:
        entry = self.entry(key)
        return self._fetch(key, entry["bytes"], entry["sha256"])

    def read(self, key: str) -> bytes:
        with self._locks[hash(key) % len(self._locks)]:
            return self._cached(key)

    def backend_data(self, name: str) -> dict:
        return json.loads(self.read("data/backend/app/" + name + ".json"))


store = ResourceStore()
router = APIRouter(include_in_schema=False)


def byte_range(header: str, length: int) -> tuple[int, int]:
    match = re.fullmatch(r"bytes=(\d{0,16})-(\d{0,16})", header.strip())
    if match and any(match.groups()):
        first, last = match.groups()
        start = int(first) if first else max(0, length - int(last))
        end = min(length - 1, int(last)) if first and last else length - 1
        if start <= end:
            return start, end
    raise HTTPException(416, "无效的资源范围", headers={"Content-Range": f"bytes */{length}"})


def asset(request: Request):
    path = request.url.path.lstrip("/")
    if path.startswith("resources/"):
        key = "data/front/src/lib/" + path.removeprefix("resources/")
    else:
        key = "public/" + path
    entry = store.entry(key)
    length = entry["bytes"]
    etag = '"' + entry["sha256"] + '"'
    headers = {
        "Content-Type": entry["mime"], "Accept-Ranges": "bytes", "ETag": etag,
        "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff",
    }
    if request.headers.get("if-none-match") in (etag, "*"):
        return Response(status_code=304, headers=headers)
    start, end, status = 0, length - 1, 200
    part = request.headers.get("range")
    if part and request.headers.get("if-range", etag) == etag:
        start, end = byte_range(part, length)
        headers["Content-Range"] = f"bytes {start}-{end}/{length}"
        status = 206
    size = end - start + 1
    headers["Content-Length"] = str(size)
    if request.method == "HEAD":
        return Response(status_code=status, headers=headers)

    # 先校验整个对象，避免发出成功响应后才发现损坏。分块写出以限制传输层的单次缓冲。
    data = store.read(key)
    if size <= CHUNK_SIZE:
        return Response(data[start:end + 1], status_code=status, headers=headers)

    async def chunks():
        for offset in range(start, end + 1, CHUNK_SIZE):
            yield data[offset:min(offset + CHUNK_SIZE, end + 1)]

    return StreamingResponse(chunks(), status_code=status, headers=headers)


for route in (*ROOT_FILES, "studios/{file:path}", "vocabulary/{file:path}", "kana/{file:path}", "resources/{file}"):
    router.add_api_route("/" + route, asset, methods=["GET", "HEAD"])
