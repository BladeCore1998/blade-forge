"""显式创建独立模拟数据。只在整套表为空时写入。"""
from datetime import date, timedelta
from decimal import Decimal
from random import Random

from ..migrations.runner import migrate_mysql
from .registry import connection

PREFIX = "bf_ask_rel_"
COLUMNS = {
    "stores": "store_code,store_name,city,district",
    "customers": "customer_id,tier,acquisition",
    "products": "product_id,product_name,category,brand",
    "orders": "order_id,customer_id,store_code,placed_on,channel,paid_total,freight",
    "lines": "order_id,line_no,product_id,quantity,line_amount,gross_profit",
}


def rows():
    random = Random(8031)
    stores = [(f"S{i+1:02}", name, city, district) for i, (name, city, district) in enumerate([
        ("西湖店", "杭州", "华东"), ("滨江店", "杭州", "华东"), ("外滩店", "上海", "华东"),
        ("天河店", "广州", "华南"), ("南山店", "深圳", "华南"), ("锦江店", "成都", "西南"),
        ("朝阳店", "北京", "华北"), ("海淀店", "北京", "华北"),
    ])]
    customers = [(i, random.choice(["普通", "银卡", "金卡", "黑金"]), random.choice(["自然到店", "朋友推荐", "内容平台"]))
                 for i in range(1, 601)]
    products, prices = [], []
    for category, names, amounts in [
        ("数码", ("蓝牙音箱", "机械键盘", "无线耳机"), (299, 389, 459)),
        ("家居", ("床头灯", "单人沙发", "收纳柜"), (99, 699, 249)),
        ("运动", ("瑜伽垫", "跑步鞋", "速干衣"), (79, 299, 129)),
        ("出行", ("行李箱", "折叠伞", "双肩包"), (399, 59, 189)),
    ]:
        for name, price, brand in zip(names, amounts, ("云岫", "林间", "观澜")):
            products.append((len(products) + 1, name, category, brand))
            prices.append(price)
    orders, lines = [], []
    for offset in range(730):
        day = date(2025, 1, 1) + timedelta(days=offset)
        for i in range(random.randint(10, 16) + (6 if day.weekday() >= 5 else 0) + (5 if day.year == 2026 else 0)):
            promo = day.year == 2026 and i < (5 if day.month >= 9 else 3)
            store = random.choice(stores[:2] if promo else stores)
            customer = random.choice(customers)
            order = len(orders) + 1
            total = Decimal(0)
            for j in range(1, random.randint(1, 4) + 1):
                product = random.randint(1, 3 if promo else len(products))
                qty = random.randint(1, 3)
                amount = Decimal(qty * prices[product-1] * random.randint(78, 100)) / 100
                total += amount
                profit = (amount * random.randint(15, 44) / 100).quantize(Decimal(".01"))
                lines.append((order, j, product, qty, amount, profit))
            channel = "小程序" if promo else random.choice(["门店自购", "商城", "小程序"])
            orders.append((order, customer[0], store[0], day, channel, total, 8 if total < 200 else 0))
    return dict(stores=stores, customers=customers, products=products, orders=orders, lines=lines)


def prepare():
    migrate_mysql()
    data = rows()
    with connection() as db, db.cursor() as cur:
        counts = {}
        for key in COLUMNS:
            cur.execute(f"SELECT COUNT(*) FROM {PREFIX}{key}")
            counts[key] = cur.fetchone()[0]
        if any(counts.values()):
            print("已有数据，跳过整套写入", counts)
            return
        for key, columns in COLUMNS.items():
            placeholders = ", ".join(["%s"] * len(columns.split(",")))
            cur.executemany(f"INSERT INTO {PREFIX}{key} ({columns}) VALUES ({placeholders})", data[key])
            print(key, len(data[key]))
        db.commit()


if __name__ == "__main__":
    prepare()
