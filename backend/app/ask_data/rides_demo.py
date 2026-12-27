"""可选的接表练习。只准备业务数据，不写入问数目录，随后在页面完成登记。"""
from datetime import timedelta
from random import Random

from ..migrations.runner import migrate_mysql
from .data import FIRST, LAST
from .registry import connection


def rows():
    rng = Random(927)
    for offset in range((LAST - FIRST).days + 1):
        day = FIRST + timedelta(days=offset)
        for station in ("西湖站", "校园站", "老城站"):
            for channel in ("扫码", "月卡"):
                for i, bike in enumerate(("通勤车", "电助力", "亲子车", "山地车")):
                    factor = 1.0 if day.year == 2025 else (1.45 if channel == "月卡" else .95)
                    if day.weekday() in (5, 6) and station != "校园站":
                        factor *= 1.8
                    if day.month in (1, 2, 12):
                        factor *= .61
                    tickets = round((58 - i * 11) * factor * rng.uniform(.6, 1.6))
                    trips = tickets * (1 if channel == "扫码" else rng.randint(2, 4))
                    yield (day, station, channel, bike, tickets, trips,
                           trips * (180 + i * 85), trips * (92 + i * 38))


def prepare():
    migrate_mysql()
    with connection() as db, db.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM bf_ask_public_rides_v1")
        if cur.fetchone()[0] == 0:
            cur.executemany("INSERT INTO bf_ask_public_rides_v1 "
                            "(ride_day, station, pass_type, bike_type, paid_orders, units, sales_cents, cost_cents) "
                            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)", list(rows()))
            db.commit()
        cur.execute("SELECT COUNT(*) FROM bf_ask_public_rides_v1")
        print("城市骑行日汇总", cur.fetchone()[0])


if __name__ == "__main__":
    prepare()
