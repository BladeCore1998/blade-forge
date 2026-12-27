"""显式初始化问数示例表。不修改任何已有记录。"""

import pymysql

from ..check_services import InvalidSetting, mysql_connection, required
from ..migrations.runner import migrate_mysql
from .data import DATASETS, INSERT, TABLE, DatasetId, demo_rows


def seed_dataset(dataset: DatasetId) -> int:
    table = DATASETS[dataset].table
    try:
        with mysql_connection(required("MYSQL_HOST")) as db, db.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) FROM {table}")
            count, = cursor.fetchone()
            if count:
                print(f"{table} 已有 {count} 行，跳过写入。")
                return 0 if count == len(demo_rows(dataset)) else 1
            rows = demo_rows(dataset)
            cursor.executemany(INSERT.replace(TABLE, table).replace("?", "%s"), rows)
            cursor.execute(f"SELECT COUNT(*) FROM {table}")
            if cursor.fetchone() != (len(rows),):
                print("行数核对失败，撤销写入。")
                db.rollback()
                return 1
            db.commit()
            print(f"{table} 已写入 {len(rows)} 行模拟数据。")
            return 0
    except (InvalidSetting, pymysql.MySQLError, OSError, ValueError) as exc:
        code = exc.args[0] if exc.args and isinstance(exc.args[0], int) else type(exc).__name__
        print(f"初始化失败（{code}），请检查 MySQL 连接和写入权限。")
        return 1


def main() -> int:
    migrate_mysql()
    return max(seed_dataset(dataset) for dataset in DATASETS)


if __name__ == "__main__":
    raise SystemExit(main())
