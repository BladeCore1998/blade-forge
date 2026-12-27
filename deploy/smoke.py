"""从统一入口检查 API、静态页面与脚本。浏览器渲染由 Playwright 验证。"""

import json
import re
import sys
from urllib.error import HTTPError
from urllib.request import urlopen


def check(origin: str, *, without_storage: bool = False) -> None:
    def read(path: str) -> str:
        with urlopen(origin + path, timeout=45) as response:
            return response.read().decode()

    assert json.loads(read("/api/v1/health"))["status"] == "ok"
    assert json.loads(read("/api/v1/ready"))["status"] == "ready"
    profile = json.loads(read("/api/v1/site"))
    assert all(profile[key].strip() for key in ("email", "biography", "tagline"))
    homepage = read("/")
    assert "Blade Forge" in homepage and '<div id="root">' in homepage
    script = re.search(r'<script type="module"[^>]* src="(/[^"]+)"', homepage)
    assert script, "未找到前端入口脚本"
    with urlopen(origin + script[1], timeout=10) as response:
        assert "javascript" in response.headers.get_content_type() and response.read(1)
    assert "sales" in json.loads(read("/api/v1/ask/catalog"))["metrics"]
    if without_storage:
        for path in ("/api/v1/workflow/catalog", "/favicon.svg"):
            try:
                read(path)
            except HTTPError as error:
                assert error.code == 503, path
            else:
                raise AssertionError(f"{path} 在未配置存储时应返回 503")
    else:
        assert len(json.loads(read("/api/v1/workflow/catalog"))["roles"]) >= 3
        assert "<svg" in read("/favicon.svg")
    units = ("skyline", "elaina", "bear", "brief", "ask-data", "workflow", "vocabulary", "kana")
    for unit in units:
        path = "/tools/" + unit
        assert script[1] in read(path), path
    for path in ("/tools/missing", "/api/v1/missing"):
        try:
            read(path)
        except HTTPError as error:
            assert error.code == 404, path
            if path.startswith("/api/"):
                assert error.headers.get_content_type() == "application/json"
        else:
            raise AssertionError(f"{path} 应返回 404")
    print(f"首页、{len(units)} 个实验及 API 联通检查通过")


if __name__ == "__main__":
    args = [arg for arg in sys.argv[1:] if arg != "--without-storage"]
    check(args[0].rstrip("/") if args else "http://127.0.0.1:8000", without_storage="--without-storage" in sys.argv)
