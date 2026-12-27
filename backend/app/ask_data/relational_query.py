"""从结构化计划编译只读聚合。分组沿多对一方向，反向筛选用半连接。"""
from dataclasses import dataclass, field
from datetime import timedelta
from decimal import Decimal
from typing import Literal
import re

from pydantic import Field, model_validator

from .planner import dates
from .query import StrictModel, baseline_period
from .schema_graph import HINT, Ambiguous, Graph, NUMBERS, quote

AGGS = {"sum": "合计", "avg": "平均", "max": "最大", "min": "最小", "count": "行数", "distinct": "去重数",
        "ticket": "客单价", "margin": "毛利率"}
LINE_AMOUNT = "bf_ask_rel_lines.line_amount"


class RelPlan(StrictModel):
    measure: str = Field(min_length=3, max_length=130)
    aggregation: Literal["sum", "avg", "min", "max", "count", "distinct", "ticket", "margin"] = "sum"
    groups: list[str] = Field(default_factory=list, max_length=3)
    filters: dict[str, str] = Field(default_factory=dict, max_length=8)
    dateField: str | None = None
    period: str = Field(default="", max_length=80)
    grain: Literal["day", "month", "year"] = "month"
    compare: Literal["none", "previous", "yoy"] = "none"
    limit: int = Field(default=12, ge=1, le=50, strict=True)
    order: Literal["asc", "desc"] = "desc"

    @model_validator(mode="after")
    def valid(self):
        if any(not v or len(v) > 120 for v in self.filters.values()) or len(set(self.groups)) != len(self.groups):
            raise ValueError("筛选值或分组不正确")
        return self


def validate(graph, plan):
    col = graph.column(plan.measure)
    if plan.aggregation in ("ticket", "margin"):
        if col.id != LINE_AMOUNT:
            raise Ambiguous("请在零售明细金额上计算客单价或毛利率")
        graph.column(col.table + (".order_id" if plan.aggregation == "ticket" else ".gross_profit"))
    if plan.aggregation not in ("count", "distinct") and (col.kind not in NUMBERS or col.role == "key"):
        raise Ambiguous("请用数值字段求和或平均，编号字段可用于去重计数")
    if plan.dateField and graph.column(plan.dateField).role != "date":
        raise Ambiguous("请选择日期或时间字段")
    if not plan.dateField and (plan.period or plan.compare != "none"):
        raise Ambiguous("没有可用的时间字段，请选择业务日期或清除时间条件")
    for key in plan.groups:
        group = graph.column(key)
        graph.route(col.table, group.table, reverse=plan.aggregation == "distinct")
    for key in [*plan.filters, *([plan.dateField] if plan.dateField else [])]:
        graph.route(col.table, graph.column(key).table, reverse=True)


def ref(col):
    return quote(col.table) + "." + quote(col.name)


def compile_from(graph, root, keys, *, reverse=False, inner=False):
    sql, links = quote(root), []
    seen = {root}
    for key in keys:
        for left, right, edge in graph.route(root, graph.column(key).table, reverse=reverse):
            if right in seen:
                continue
            if left not in seen:
                raise Ambiguous("无法唯一确定关联顺序")
            conditions = [ref(graph.tables[edge.child].columns[a]) + " = " + ref(graph.tables[edge.parent].columns[b])
                          for a, b in edge.pairs]
            join = "JOIN" if inner or right == edge.child else "LEFT JOIN"
            sql += f"\n{join} {quote(right)} ON " + " AND ".join(conditions)
            links.append(edge)
            seen.add(right)
    return sql, links


def compile_query(graph, plan, window, groups, *, independent=False, batch=()):
    measure = graph.column(plan.measure)
    root = measure.table
    params, clauses = [], []
    for key, value in plan.filters.items():
        clauses.append(ref(graph.column(key)) + " = %s")
        params.append(value)
    criteria = list(plan.filters)
    if window:
        criteria.append(plan.dateField)
        day = ref(graph.column(plan.dateField))
        clauses.extend([day + " >= %s", day + " < %s"])
        params.extend([window[0].isoformat(), (window[1] + timedelta(days=1)).isoformat()])
    forward = True
    for key in criteria:
        try:
            graph.route(root, graph.column(key).table)
        except Ambiguous:
            forward = False
    pk = graph.tables[root].pk
    # 去重计数可直接沿明细方向连接。时间和商品条件必须约束同一条明细。
    semi = plan.aggregation != "distinct" and (not forward or (independent and pk and any(
        graph.column(k).table != root for k in criteria)))
    if semi and not pk:
        raise Ambiguous("反向筛选需要主表有主键，无法保证每条记录只计算一次")
    source, edges = compile_from(graph, root, groups if semi else [*groups, *criteria],
                                 reverse=plan.aggregation == "distinct")
    where = " AND ".join(clauses)
    if semi:
        matching, extra = compile_from(graph, root, criteria, reverse=True, inner=True)
        ids = ", ".join(ref(graph.tables[root].columns[k]) for k in pk)
        where = f"({ids}) IN (SELECT {ids} FROM {matching}\nWHERE {where})"
        edges.extend(extra)
    def expression(item):
        target = ref(graph.column(item.measure))
        agg = item.aggregation
        if agg == "count":
            return "COUNT(*)"
        if agg == "distinct":
            return f"COUNT(DISTINCT {target})"
        if agg == "ticket":
            order = ref(graph.column(root + ".order_id"))
            return f"ROUND(SUM({target}) / NULLIF(COUNT(DISTINCT {order}), 0), 2)"
        if agg == "margin":
            profit = ref(graph.column(root + ".gross_profit"))
            return f"ROUND(SUM({profit}) * 100 / NULLIF(SUM({target}), 0), 2)"
        return f"{dict(sum='SUM', avg='AVG', min='MIN', max='MAX')[agg]}({target})"
    projection = []
    for i, key in enumerate(groups):
        col = graph.column(key)
        expr = ref(col)
        if col.role == "date":
            width = {"day": 10, "month": 7, "year": 4}[plan.grain]
            expr = f"LEFT(CAST({expr} AS CHAR), {width})"
        projection.append(f"{expr} AS g{i}")
    projection.append(expression(plan) + " AS metric")
    for i, other in enumerate(batch):
        if (graph.column(other.measure).table != root or (other.aggregation == "distinct") != (plan.aggregation == "distinct")
                or other.filters != plan.filters or other.dateField != plan.dateField or other.grain != plan.grain):
            raise Ambiguous("无法共用当前指标的统计范围")
        projection.append(expression(other) + f" AS m{i}")
    projection.append("COUNT(*) AS row_count")
    sql = f"SELECT {HINT} " + ", ".join(projection) + "\nFROM " + source
    if where:
        sql += "\nWHERE " + where
    if groups:
        cols = ", ".join("g" + str(i) for i in range(len(groups)))
        sql += f"\nGROUP BY {cols} ORDER BY {cols} LIMIT 301"
    return sql, params, list(dict.fromkeys(edges))


def number(value):
    if value is None:
        return None
    if isinstance(value, int):
        return value
    return float(round(value, 4))


def difference(a, b):
    return None if a is None or b is None else round(a - b, 4)


def change(a, b):
    return None if not b or a is None else round((a - b) / abs(b) * 100, 2)


@dataclass
class Run:
    graph: Graph
    cursor: object
    trace: list = field(default_factory=list)
    links: list = field(default_factory=list)
    checks: int = 0
    notes: list = field(default_factory=list)
    batch: tuple = ()
    cache: dict = field(default_factory=dict)

    def execute(self, title, sql, params, edges=()):
        if len(self.trace) >= 32:
            raise Ambiguous("已达到分析查询上限，请缩小问题范围")
        self.cursor.execute(sql, tuple(params))
        rows = self.cursor.fetchall()
        self.trace.append(dict(title=title, sql=sql, params=params, count=len(rows)))
        for edge in edges:
            if edge not in self.links:
                self.links.append(edge)
        return rows

    def periods(self, plan):
        if not plan.dateField:
            return None, None
        col = self.graph.column(plan.dateField)
        sql = f"SELECT {HINT} DATE(MIN({quote(col.name)})), DATE(MAX({quote(col.name)})) FROM {quote(col.table)}"
        first, last = self.execute("读取日期范围", sql, [])[0]
        if not first or not last:
            raise Ambiguous("所选时间字段没有有效日期")
        try:
            start, end = dates(plan.period.replace("去年同期", ""), None, first, last) if plan.period else (first, last)
            if not start <= end or start > last or end < first:
                raise Ambiguous(f"时间超出数据范围 {first} 至 {last}")
            start, end = max(first, start), min(last, end)
            from types import SimpleNamespace
            before = baseline_period(SimpleNamespace(start=start, end=end, compare=plan.compare))
        except Ambiguous:
            raise
        except (ValueError, KeyError, OverflowError):
            raise Ambiguous("日期无法识别，请检查起止日期") from None
        if before and before[0] < first:
            self.notes.append("缺少完整对比期，当前只分析本期。")
            before = None
        return (start, end), before

    def read(self, plan, window, groups, title):
        if not self.batch:
            command = compile_query(self.graph, plan, window, groups, independent=not groups)
            return self.execute(title, *command)
        # 只在同表、同一关联方向和相同范围内共用扫描，按投影位置恢复各指标的独立校验。
        key = (window, tuple(groups))
        if key not in self.cache:
            command = compile_query(self.graph, self.batch[0], window, groups, independent=not groups,
                                    batch=self.batch[1:])
            self.cache[key] = self.execute(title + f" · 合并 {len(self.batch)} 项", *command)
        index = len(groups) + self.batch.index(plan)
        return [(*row[:len(groups)], row[index], row[-1]) for row in self.cache[key]]

    def total(self, plan, window, title):
        value, count = self.read(plan, window, [], title)[0]
        return number(value), count

    def grouped(self, plan, window, groups, title, total):
        rows = self.read(plan, window, groups, title)
        if len(rows) > 300:
            raise Ambiguous("分组超过 300 组，请缩短日期范围或减少分组字段")
        if plan.aggregation != "distinct":
            if sum(row[-1] for row in rows) != total[1]:
                raise Ambiguous("关联行数与独立读数不一致，已停止输出分析结论")
            if plan.aggregation in ("sum", "count") and total[0] is not None:
                value = sum(Decimal(str(r[-2] or 0)) for r in rows)
                if abs(value - Decimal(str(total[0]))) > Decimal(".0001"):
                    raise Ambiguous("分组金额与独立合计不一致，请检查关联条件")
            self.checks += 1
        return {tuple(None if val is None else str(val) for val in row[:-2]): number(row[-2]) for row in rows}

    def breakdown(self, plan, title, groups, window, before, total, previous):
        current = self.grouped(plan, window, groups, title, total)
        old = self.grouped(plan, before, groups, title + " · 对比期", previous) if before else {}
        timeline = any(self.graph.column(k).role == "date" for k in groups)
        rolling = timeline and plan.compare == "previous" and plan.dateField in groups
        if timeline and (before or rolling):
            # 合计对比整个上一期间，趋势点与上一个自然时间单位对比。缺失或不完整的月份不补零。
            from datetime import date
            from .query import shift_month, year_before
            def peer_value(labels):
                keys = list(labels)
                for i, key in enumerate(groups):
                    if self.graph.column(key).role != "date" or not keys[i]:
                        continue
                    value = keys[i]
                    d = date.fromisoformat(value + {4: "-01-01", 7: "-01", 10: ""}[len(value)])
                    if plan.compare == "yoy" or plan.grain == "year":
                        d = year_before(d)
                    elif plan.grain == "month":
                        if d < window[0] or shift_month(d, 1) > window[1] + timedelta(days=1):
                            return None
                        d = shift_month(d, -1)
                        if d < window[0] and (not before or d < before[0] or
                                               shift_month(d, 1) > before[1] + timedelta(days=1)):
                            return None
                    else:
                        d -= timedelta(days=1)
                    keys[i] = d.isoformat()[:len(value)]
                if rolling and tuple(keys) in current:
                    return current[tuple(keys)]
                return old.get(tuple(keys))
        else:
            def peer_value(labels):
                return old.get(labels)
        rows = []
        for labels, value in current.items():
            prev = peer_value(labels)
            diff = difference(value, prev)
            rows.append(dict(labels=labels, value=value, before=prev, delta=diff,
                             change=diff if plan.aggregation == "margin" else change(value, prev)))
        if not timeline:
            sign = -1 if plan.order == "desc" else 1
            rows.sort(key=lambda r: (r["value"] is None, sign * (r["value"] or 0)))
        return rows
