"""从统一入口检查 API、静态页面与脚本。浏览器渲染由 Playwright 验证。"""

import json
import re
import sys
from urllib.error import HTTPError
from urllib.request import urlopen


def check(origin: str) -> None:
    def read(path: str) -> str:
        with urlopen(origin + path, timeout=10) as response:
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
    for unit in ("galaxy", "aurora", "kaleidoscope", "codec", "json-diff", "brief"):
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
    print("首页、六个实验及 API 联通检查通过")


if __name__ == "__main__":
    check(sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000")
