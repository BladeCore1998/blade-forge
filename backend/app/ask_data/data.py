"""问数查询只读日汇总数据。模拟数据由显式命令填充。"""

import sqlite3
from contextlib import closing, contextmanager, suppress
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import date, timedelta
from functools import lru_cache
from os import getenv
from queue import Empty, LifoQueue
from random import Random
from threading import BoundedSemaphore
from time import monotonic, sleep
from typing import Annotated

from pydantic import Field
from pymysql import MySQLError, OperationalError

from ..check_services import mysql_connection, required
from ..migrations.runner import ROOT, migrate_sqlite

FIRST = date(2025, 1, 1)
LAST = date(2026, 12, 31)
DIMENSIONS = {
    "region": ["华东", "华南", "华北", "西南"],
    "channel": ["天猫", "京东", "门店"],
    "category": ["冲锋衣", "徒步鞋", "帐篷", "背包", "睡袋"],
}
TABLE = "bf_ask_sales_demo_v1"
DatasetId = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{1,31}$")]


@dataclass(frozen=True)
class Dataset:
    name: str
    description: str
    table: str
    dimensions: dict[str, list[str]]
    region: str
    category: str
    sales: str
    units: str
    unit: str
    first: date = FIRST
    last: date = LAST
    mapping: dict[str, str] = field(default_factory=dict)
    currency: str = "cent"
    rules: tuple = ()
    aliases: dict[str, list[str]] = field(default_factory=dict)
    revision: int = 0
    simulated: bool = True
    allow_model: bool = True

    def sql_source(self) -> str:
        if not self.mapping:
            return self.table
        columns = []
        for key, column in self.mapping.items():
            value = f"`{column}`"
            if key == "sold_on":
                value = f"CAST({value} AS CHAR(10))"
            if key in ("sales_cents", "cost_cents") and self.currency == "yuan":
                value = f"ROUND({value} * 100)"
            columns.append(f"{value} AS `{key}`")
        return "(SELECT " + ", ".join(columns) + f" FROM `{self.table}`) AS facts"


# 标识符全部由后端控制，前端只传数据源代号。
DATASETS: dict[DatasetId, Dataset] = {
    "outdoor": Dataset("山野户外", "户外零售", TABLE, DIMENSIONS, "区域", "品类", "销售额", "销量", "件"),
    "coffee": Dataset("街角咖啡", "门店经营", "bf_ask_coffee_demo_v1", {
        "region": ["滨江店", "湖畔店", "大学城店", "科技园店"],
        "channel": ["外卖", "自提", "堂食"],
        "category": ["美式", "拿铁", "摩卡", "冷萃", "果茶"],
    }, "门店", "饮品", "营业额", "售出杯数", "杯"),
    "cinema": Dataset("光影影院", "电影票房", "bf_ask_cinema_demo_v1", {
        "region": ["北京", "上海", "广州", "成都"],
        "channel": ["购票平台", "小程序", "柜台"],
        "category": ["喜剧", "科幻", "动作", "动画", "悬疑"],
    }, "城市", "影片类型", "票房", "售票量", "张"),
    "books": Dataset("知行书店", "图书销售", "bf_ask_books_demo_v1", {
        "region": ["华东", "华南", "华北", "西南"],
        "channel": ["网上商城", "直播间", "实体店"],
        "category": ["文学", "经管", "科技", "少儿", "历史"],
    }, "区域", "图书分类", "销售额", "售出册数", "册"),
}


active_sources: ContextVar[dict[str, Dataset]] = ContextVar("ask_sources", default=DATASETS)


def source_for(key: str) -> Dataset:
    if key not in active_sources.get():
        raise ValueError("数据源未登记或已停用，请刷新数据字典")
    return active_sources.get()[key]


INSERT = f"""INSERT INTO {TABLE}
    (sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)"""


@lru_cache(maxsize=4)
def demo_rows(dataset: DatasetId = "outdoor") -> list[tuple]:
    # 每笔已付订单只含一个品类，可直接累加。固定种子使两个数据库的结果可核对。
    if dataset != "outdoor":
        return business_rows(dataset)
    rng = Random(2601)
    rows = []
    for offset in range((LAST - FIRST).days + 1):
        day = FIRST + timedelta(days=offset)
        for r, region in enumerate(DIMENSIONS["region"]):
            for c, channel in enumerate(DIMENSIONS["channel"]):
                for p, category in enumerate(DIMENSIONS["category"]):
                    promo = c < 2 and (day.month, day.day) in {(6, 18), (11, 11), (12, 12)}
                    season = day.month in ((10, 11, 12, 1, 2) if p in (0, 4) else (4, 5, 6, 7, 8))
                    demand = (12, 16, 5, 19, 9)[p] * (1.35, 1.1, .97, .82)[r] * (1.1, .86, 1)[c]
                    if day.year == 2026:
                        demand *= (1.22, 1.08, .93)[c] * (1 + offset % 365 / 3000)
                    if day.month == 11 and c == 0:
                        demand *= 1.6
                    if day.weekday() >= 5 and c == 2:
                        demand *= 1.5
                    orders = round(demand * (1.4 if season else 1) * (5 if promo else 1) * rng.uniform(.6, 1.4))
                    units = orders + rng.randint(0, orders // 3)
                    gross = (639, 429, 1199, 269, 329)[p] * units * 100
                    sales = round(gross * (.76 if promo else rng.uniform(.87, 1)))
                    cost = round(gross * (.60, .56, .67, .49, .53)[p])
                    rows.append((day.isoformat(), region, channel, category, orders, units, sales, cost))
    return rows


def business_rows(dataset: DatasetId) -> list[tuple]:
    # 各业态独立定价、渠道增长和季节性，订单与件数分别生成。
    seed, prices, costs, volumes, growth = {
        "coffee": (2602, (16, 23, 26, 24, 18), (29, 41, 42, 34, 36), (38, 48, 17, 15, 20), (1.15, 1.32, .94)),
        "cinema": (2603, (42, 65, 50, 38, 48), (60, 68, 62, 55, 59), (22, 19, 21, 14, 13), (1.06, 1.19, .89)),
        "books": (2604, (49, 89, 119, 38, 68), (56, 59, 63, 48, 52), (26, 14, 15, 32, 18), (1.1, 1.53, .97)),
    }[dataset]
    dims = DATASETS[dataset].dimensions
    rng = Random(seed)
    rows = []
    for offset in range((LAST - FIRST).days + 1):
        day = FIRST + timedelta(days=offset)
        weekend = day.weekday() >= 5
        for r, region in enumerate(dims["region"]):
            for c, channel in enumerate(dims["channel"]):
                for p, category in enumerate(dims["category"]):
                    demand = volumes[p] * (1.25, 1.07, .93, .8)[r] * (1.22, .8, 1)[c]
                    if day.year == 2026:
                        demand *= growth[c]
                    if dataset == "coffee":
                        if r == 3:
                            demand *= .4 if weekend else 1.7
                        if p in (3, 4) and day.month in (6, 7, 8):
                            demand *= 2.4
                    elif dataset == "cinema":
                        if weekend or day.month in (2, 7, 8, 10):
                            demand *= 2.5 if p in (0, 3) else 1.7
                    elif (c == 1 and day.month in (6, 11)) or (p == 3 and day.month in (2, 9)):
                        demand *= 2.1
                    orders = round(demand * rng.uniform(.7, 1.3))
                    units = orders + rng.randint(0, orders // 2 if dataset == "coffee" else orders)
                    gross = units * prices[p] * 100
                    sales = round(gross * rng.uniform(.78 if c != 2 else .88, 1))
                    rows.append((day.isoformat(), region, channel, category, orders, units, sales, gross * costs[p] // 100))
    return rows


_slots = BoundedSemaphore(6)
_idle = LifoQueue(maxsize=6)


def retry_read(operation, *args):
    """只重做完整的只读事务，避免跨快照拼接结果或重复调用模型。"""
    try:
        return operation(*args)
    except OperationalError as error:
        if not error.args or error.args[0] not in (2002, 2003, 2006, 2013):
            raise
    sleep(0.15)
    return operation(*args)


@contextmanager
def read_session():
    """只复用问数读连接。管理写入不经过此池，模型调用期间不占连接。"""
    if not _slots.acquire(timeout=4):
        raise TimeoutError("问数查询繁忙")
    db = None
    try:
        try:
            used, db = _idle.get_nowait()
            _idle.task_done()
            if monotonic() - used > 30:
                with suppress(MySQLError):
                    db.close()
                db = None
            else:
                db.ping(reconnect=False)
        except (Empty, MySQLError, OSError):
            if db is not None:
                with suppress(MySQLError, OSError):
                    db.close()
                db = None
        if db is None:
            db = mysql_connection(required("MYSQL_HOST"), timeout=6)
        with db.cursor() as cursor:
            cursor.execute("START TRANSACTION READ ONLY")
            yield cursor, "mysql"
        db.rollback()
        _idle.put_nowait((monotonic(), db))
        db = None
    finally:
        if db is not None:
            with suppress(MySQLError, OSError):
                db.close()
        _slots.release()


@contextmanager
def reader(dataset: DatasetId = "outdoor"):
    # 测试明确启用隔离数据。连接失败、空表和权限不足均不切换数据源。
    if getenv("ASK_TEST_FIXTURE") == "1":
        with closing(sqlite3.connect(":memory:")) as db:
            table = DATASETS[dataset].table
            migrate_sqlite(db, ROOT / "ask_fixture")
            db.executemany(INSERT.replace(TABLE, table), demo_rows(dataset))
            db.execute("PRAGMA query_only = ON")
            yield db.cursor(), "sqlite"
        return
    if getenv("ASK_REGISTRY") == "1":
        with read_session() as session:
            yield session
        return
    with mysql_connection(required("MYSQL_HOST")) as db, db.cursor() as cursor:
        cursor.execute("START TRANSACTION READ ONLY")
        yield cursor, "mysql"
