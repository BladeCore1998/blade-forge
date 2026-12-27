"""显式执行的 MySQL 目录初始化。只新增缺失的演示表与配置。"""
from datetime import timedelta
from decimal import Decimal
from random import Random

from ..migrations.runner import migrate_mysql
from .data import DATASETS, FIRST, LAST
from .registry import (BAKERY, FIELDS, SOURCES, Definition,
                       connection, inspect_table, store_definition)
from .seed import seed_dataset

BAKERY_FIELDS = ("biz_day", "shop", "sale_path", "product", "tickets", "pieces", "paid_yuan", "cost_yuan")


def bakery_rows():
    rng = Random(426)
    for offset in range((LAST - FIRST).days + 1):
        day = FIRST + timedelta(days=offset)
        for i, shop in enumerate(["南岸店", "大学路店", "市集店", "金融街店"]):
            for j, channel in enumerate(["外送", "预约", "到店"]):
                for k, item in enumerate(["可颂", "吐司", "蛋糕", "贝果", "曲奇"]):
                    factor = (1.1, 1.6, .93)[j] if day.year == LAST.year else 1
                    if day.year == LAST.year and day.month >= 10 and j == 1 and k == 2:
                        factor *= 2.6
                    orders = round((32 - 4 * i) * factor * (1.4 if day.weekday() >= 5 else 1) * rng.uniform(.6, 1.4))
                    units = orders + rng.randint(0, orders)
                    gross = units * (1600, 2300, 7600, 1400, 2200)[k]
                    yield (day, shop, channel, item, orders, units,
                           Decimal(round(gross * rng.uniform(.83, 1))) / 100, Decimal(round(gross * .43)) / 100)


def bootstrap():
    migrate_mysql()
    for dataset in DATASETS:
        if seed_dataset(dataset):
            raise RuntimeError("内置数据校验失败，已停止登记")
    specs = [Definition(
        dataset=code, table=s.table, name=s.name, description=s.description, category=s.category,
        region=s.region, sales=s.sales, units=s.units, unit=s.unit, currency="cent",
        mapping=dict(zip(FIELDS, FIELDS)), allowModel=True,
        aliases={"sales": ["实收额"], "orders": ["成交笔数"]},
    ) for code, s in DATASETS.items()]
    specs.append(Definition(
        dataset="bakery", table=BAKERY, name="麦穗烘焙", description="烘焙零售", category="烘焙品",
        region="门店", sales="营业额", units="售出个数", unit="个", currency="yuan",
        mapping=dict(zip(FIELDS, BAKERY_FIELDS)), allowModel=True,
        aliases={"sales": ["实收额", "营业收入"], "orders": ["成交笔数"]},
        rules=[
            {"key": "unit_price", "name": "件均价", "unit": "元", "numerator": "sales",
             "denominator": "units", "aliases": ["平均售价", "单品均价"]},
            {"key": "basket", "name": "连带率", "unit": "个", "numerator": "units",
             "denominator": "orders", "aliases": ["每单件数"]},
            {"key": "cost_rate", "name": "成本率", "unit": "%", "numerator": "cost",
             "denominator": "sales", "aliases": ["成本占比"]},
        ],
    ))
    with connection() as db, db.cursor() as cur:
        cur.execute(f"SELECT COUNT(*) FROM {BAKERY}")
        if not cur.fetchone()[0]:
            cur.executemany(f"INSERT INTO {BAKERY} ({', '.join(BAKERY_FIELDS)}) "
                            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)", list(bakery_rows()))
        for spec in specs:
            cur.execute(f"SELECT revision FROM {SOURCES} WHERE code=%s", (spec.dataset,))
            if not cur.fetchone():
                snap = inspect_table(cur, spec)
                if snap["count"] != 43800:
                    raise ValueError("演示表行数异常")
                store_definition(cur, spec, snap)
                print(spec.name, snap["count"], "登记成功")
        db.commit()


if __name__ == "__main__":
    bootstrap()
