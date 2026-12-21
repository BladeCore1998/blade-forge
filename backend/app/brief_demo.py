"""仅用仓库内的虚构数据和预设 SQL 演示简报取数。"""

import sqlite3
from contextlib import closing
from pathlib import Path

_SQL = Path(__file__).with_name("sql")
_SEED = (_SQL / "brief_demo.sql").read_text(encoding="utf-8")
QUERIES = {
    key: (_SQL / f"{key}.sql").read_text(encoding="utf-8").strip()
    for key in ("orders", "categories")
}


def query_demo(key: str) -> list[dict]:
    sql = QUERIES[key]
    # 每次取数独立建库，查询阶段只读，不打开宿主机上的其他数据库。
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript(_SEED)
        db.execute("PRAGMA query_only = ON")
        db.row_factory = sqlite3.Row
        return [dict(row) for row in db.execute(sql)]
