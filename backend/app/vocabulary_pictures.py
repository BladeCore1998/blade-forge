"""只允许读取 RustFS 上的公开词卡配图，客户端不能指定桶或完整对象键。"""

import re
from contextlib import closing
from functools import lru_cache
from io import BytesIO
from threading import Lock

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import HTTPException, Response
from PIL import Image

from .check_services import InvalidSetting, required, rustfs_client

PREFIX = "vocabulary/pictures/v1/"
OBJECT = r"objects/[a-f0-9]{2,6}(?:-[a-f0-9]{2,6}){0,4}\.webp"
PICTURE = re.compile(rf"(?:travel\.webp|life\.webp|{OBJECT})")
VARIANT = re.compile(rf"(thumb|card)/({OBJECT}|scenes/([0-9]|[12][0-9]|3[01])\.webp)")
MAX_BYTES = 512 * 1024


def decode(data: bytes, *, atlas: bool = False) -> Image.Image:
    with Image.open(BytesIO(data), formats=["WEBP"]) as image:
        if max(image.size) > (1280 if atlas else 320) or getattr(image, "is_animated", False):
            raise ValueError
        if atlas and (image.width != image.height or image.width < 1024):
            raise ValueError
        return image.copy()


def compress(tile: Image.Image, thumbnail: bool, scene: bool) -> bytes:
    """只输出固定尺寸，细节较多的单幅场景同时供放大查看。"""
    if thumbnail:
        width, quality, alpha = 72, 60, 55
    elif scene:
        width, quality, alpha = 310, 79, 85
    else:
        width, quality, alpha = 176, 69, 65
    tile.thumbnail((width, width), Image.Resampling.LANCZOS)
    result = BytesIO()
    tile.save(result, "WEBP", quality=quality, alpha_quality=alpha)
    return result.getvalue()


class PictureStore:
    def __init__(self):
        self._lock = Lock()
        self._client = None
        # 仅缓存两份原图集和最近使用的压缩结果，不写磁盘或为每种尺寸另存对象。
        self._atlas_lock = Lock()
        self._atlas = lru_cache(maxsize=2)(self._decode_atlas)
        self._variant = lru_cache(maxsize=384)(self._render)

    def _connect(self):
        with self._lock:
            if self._client is None:
                self._client = rustfs_client(required("RUSTFS_ENDPOINT").strip())
            return self._client

    def prepare(self):
        # 只初始化本地客户端和解码器，不探测存储桶、不预下载图片。
        try:
            self._connect()
            Image.init()
        except (InvalidSetting, BotoCoreError, OSError):
            # 配图是可选资源，读取时会重试并返回相应的 HTTP 状态。
            return

    def close(self):
        self._variant.cache_clear()
        self._atlas.cache_clear()
        with self._lock:
            if self._client is not None:
                self._client.close()
                self._client = None

    def _download(self, name: str) -> bytes:
        try:
            bucket = required("RUSTFS_BUCKET").strip()
            obj = self._connect().get_object(Bucket=bucket, Key=PREFIX + name)
            with closing(obj["Body"]) as body:
                data = body.read(MAX_BYTES + 1)
        except ClientError as exc:
            if exc.response["Error"]["Code"] == "NoSuchKey":
                raise HTTPException(404, "配图不存在") from None
            raise HTTPException(503, "配图暂不可用") from None
        except (InvalidSetting, BotoCoreError, OSError):
            raise HTTPException(503, "配图暂不可用") from None
        if len(data) > MAX_BYTES or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            raise HTTPException(502, "配图格式错误")
        return data

    def _decode_atlas(self, name: str) -> Image.Image:
        return decode(self._download(name), atlas=True)

    def _render(self, size: str, name: str, index: str | None) -> bytes:
        try:
            if index is None:
                data = self._download(name)
                encoded = compress(decode(data), size == "thumb", False)
                return min(data, encoded, key=len)

            scene = int(index)
            with self._atlas_lock:
                atlas = self._atlas("travel.webp" if scene < 16 else "life.webp")
            # 按单元格中心切分，每边内收 2px 避免相邻画面漏边。
            row, col = divmod(scene % 16, 4)
            step = atlas.width / 4
            tile = atlas.crop((round(col * step) + 2, round(row * step) + 2,
                               round((col + 1) * step) - 2, round((row + 1) * step) - 2))
            return compress(tile, size == "thumb", True)
        except (OSError, ValueError, Image.DecompressionBombError):
            raise HTTPException(502, "配图格式错误") from None

    def read(self, name: str) -> Response:
        variant = VARIANT.fullmatch(name)
        if variant:
            data = self._variant(*variant.groups())
        elif PICTURE.fullmatch(name):
            data = self._download(name)
        else:
            raise HTTPException(404, "配图不存在")
        return Response(data, media_type="image/webp", headers={
            "Cache-Control": "public, max-age=604800",
            "X-Content-Type-Options": "nosniff",
        })
