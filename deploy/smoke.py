"""从统一入口验证前后端版本、页面路由及站点配置。"""

import json
import sys
from urllib.request import urlopen


def check(origin: str) -> None:
    def read(path: str) -> str:
        with urlopen(origin + path, timeout=10) as response:
            return response.read().decode()

    assert json.loads(read("/api/v1/health"))["status"] == "ok"
    assert json.loads(read("/api/v1/ready"))["status"] == "ready"
    profile = json.loads(read("/api/v1/site"))
    homepage = read("/")
    assert "Blade Forge" in homepage
    assert profile["email"] in homepage, "首页未使用 API 返回的邮箱"
    for unit in ("galaxy", "aurora", "kaleidoscope", "codec", "json-diff"):
        path = "/tools/" + unit
        assert f'href="{path}"' in homepage, path
        assert f'data-unit="{unit}"' in read(path), path
    print("首页、五个实验及 API 联通检查通过")


if __name__ == "__main__":
    check(sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000")
