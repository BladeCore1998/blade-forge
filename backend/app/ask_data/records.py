"""只读浏览固定的日汇总表，独立复算所选范围的指标。"""

from pydantic import Field

from .data import source_for, reader, retry_read
from .query import Scope, measure, where_clause

PAGE_SIZE = 12


class RecordRequest(Scope):
    page: int = Field(default=1, strict=True, ge=1, le=10000)


def read_total(request: Scope, session, period, trace=None):
    cursor, source = session
    where, params = where_clause(request.filters, period)
    if source == "mysql":
        where = where.replace("?", "%s")
    table = source_for(request.dataset).sql_source()
    sql = (f"SELECT COUNT(*), SUM(paid_orders), SUM(units), SUM(sales_cents), SUM(cost_cents) "
           f"FROM {table} WHERE {where}")
    cursor.execute(sql, tuple(params))
    if trace is not None:
        trace.append({"sql": sql, "params": params})
    count, *sums = cursor.fetchone()
    return count, measure(tuple(map(int, sums)), request.dataset) if count else None


def read_records(request: RecordRequest) -> dict:
    return retry_read(_read_page, request)


def _read_page(request: RecordRequest) -> dict:
    period = (request.start, request.end)
    where, params = where_clause(request.filters, period)
    spec = source_for(request.dataset)
    table = spec.sql_source()
    with reader(request.dataset) as (cursor, source):
        if source == "mysql":
            where = where.replace("?", "%s")
        # 在同一次读事务中取全范围合计和当前页，独立于问数的分组、排序和截取。
        count, total = read_total(request, (cursor, source), period)
        page = min(request.page, max(1, (count + PAGE_SIZE - 1) // PAGE_SIZE))
        placeholders = "%s OFFSET %s" if source == "mysql" else "? OFFSET ?"
        cursor.execute(
            f"SELECT sold_on, region, channel, category, paid_orders, units, sales_cents, cost_cents "
            f"FROM {table} WHERE {where} "
            f"ORDER BY sold_on DESC, region DESC, channel DESC, category DESC LIMIT {placeholders}",
            (*params, PAGE_SIZE, (page - 1) * PAGE_SIZE),
        )
        rows = [
            {"date": day, "region": region, "channel": channel, "category": category,
             "orders": orders, "units": units, "sales": sales / 100, "cost": cost / 100}
            for day, region, channel, category, orders, units, sales, cost in cursor.fetchall()
        ]
    return {
        "source": source, "dataset": request.dataset, "table": spec.table, "count": count,
        "page": page, "pageSize": PAGE_SIZE,
        "total": total, "rows": rows,
    }
