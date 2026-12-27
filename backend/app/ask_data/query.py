"""问数的语义层。标识符来自固定映射，日期和筛选值均绑定参数。"""

from contextlib import nullcontext
from datetime import date, timedelta
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .data import DIMENSIONS, DatasetId, reader, source_for

METRICS = {
    "sales": ("销售额", "元", "已付订单的实收金额"),
    "orders": ("订单量", "笔", "已付订单笔数"),
    "units": ("销量", "件", "已售商品件数"),
    "profit": ("毛利额", "元", "销售额减去商品成本"),
    "margin": ("毛利率", "%", "毛利额合计 ÷ 销售额合计"),
    "average": ("客单价", "元", "销售额合计 ÷ 订单量合计"),
}
GROUPS = {"month": "月份", "day": "日期", "region": "区域", "channel": "渠道",
          "category": "品类", "total": "合计"}
GROUP_SQL = {"month": "SUBSTR(sold_on, 1, 7)", "day": "sold_on",
             "region": "region", "channel": "channel", "category": "category", "total": "'合计'"}
Dimension = Literal["region", "channel", "category"]


def derived(spec):
    # 业务管理员配置的同名指标和别名始终优先。
    occupied = {word for rule in spec.rules for word in (rule.key, rule.name, *rule.aliases)}
    occupied.update(word for labels in spec.aliases.values() for word in labels)
    specs = {
        "cost": ("成本", "元", "已付订单的成本合计"),
        "cost_rate": ("成本率", "%", f"成本合计 ÷ {spec.sales}合计 × 100%"),
        "unit_price": (spec.unit + "均价", "元", f"{spec.sales}合计 ÷ {spec.units}合计"),
        "basket": ("每单" + spec.unit + "数", spec.unit, f"{spec.units}合计 ÷ 订单量合计"),
        "profit_order": ("单均毛利", "元", "毛利额合计 ÷ 订单量合计"),
    }
    return {k: v for k, v in specs.items() if k not in occupied and v[0] not in occupied}


def catalog_for(dataset: DatasetId) -> dict:
    spec = source_for(dataset)
    metrics = {
        **METRICS,
        "sales": (spec.sales, "元", "已付订单的实收金额"),
        "units": (spec.units, spec.unit, f"已售数量（{spec.unit}）"),
        "profit": ("毛利额", "元", f"{spec.sales}减去成本"),
        "margin": ("毛利率", "%", f"毛利额合计 ÷ {spec.sales}合计"),
        "average": ("客单价", "元", f"{spec.sales}合计 ÷ 订单量合计"),
    }
    return {
        "dataset": dataset, "name": spec.name, "description": spec.description,
        "start": spec.first, "end": spec.last, "dimensions": spec.dimensions,
        "metrics": {**metrics, **derived(spec), **{rule.key: rule.definition() for rule in spec.rules}},
        "aliases": {**spec.aliases, **{r.key: r.aliases for r in spec.rules}},
        "revision": spec.revision, "simulated": spec.simulated, "allowModel": spec.allow_model,
        "groups": {**GROUPS, "region": spec.region, "category": spec.category},
    }


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class Scope(StrictModel):
    dataset: DatasetId = "outdoor"
    start: date
    end: date
    filters: dict[Dimension, list[str]] = Field(default_factory=dict)

    @model_validator(mode="after")
    def check_scope(self):
        spec = source_for(self.dataset)
        if not spec.first <= self.start <= self.end <= spec.last:
            raise ValueError("日期不在示例库范围内")
        for key, values in self.filters.items():
            allowed = spec.dimensions[key]
            if not values or len(set(values)) != len(values) or not set(values) <= set(allowed):
                raise ValueError("筛选值不在维度字典中")
        return self


class Plan(Scope):
    metric: str = Field(pattern=r"^[a-z][a-z0-9_]{1,31}$")
    group: Literal["month", "day", "region", "channel", "category", "total"]
    compare: Literal["none", "previous", "yoy"] = "none"
    sort: Literal["default", "asc", "desc", "growth"] = "default"
    limit: int | None = Field(default=None, ge=1, le=92, strict=True)
    explain: bool = False

    @model_validator(mode="after")
    def check(self):
        if self.metric not in catalog_for(self.dataset)["metrics"]:
            raise ValueError("指标未在当前数据源中注册")
        if self.group == "day" and (self.end - self.start).days >= 92:
            raise ValueError("按天最多查询 92 天")
        if self.sort == "growth" and self.compare == "none":
            raise ValueError("增速排序需指定对比期")
        if self.explain and self.compare == "none":
            raise ValueError("解释变化需指定对比期")
        return self


def shift_month(first: date, count: int) -> date:
    year, index = divmod(first.month - 1 + count, 12)
    return date(first.year + year, index + 1, 1)


def year_before(day):
    if day.month == 2 and day.day == 29:
        day = day.replace(day=28)
    return day.replace(year=day.year - 1)


def baseline_period(plan: Plan) -> tuple[date, date] | None:
    if plan.compare == "none":
        return None
    start, end = plan.start, plan.end
    if plan.compare == "yoy":
        return year_before(start), year_before(end)
    if start.day == 1 and (end + timedelta(days=1)).day == 1:
        months = (end.year - start.year) * 12 + end.month - start.month + 1
        return shift_month(start, -months), start - timedelta(days=1)
    return start - (end - start) - timedelta(days=1), start - timedelta(days=1)


def measure(raw: tuple, dataset: str = "outdoor") -> dict:
    orders, units, cents, cost = raw
    stats = {
        "sales": cents / 100, "orders": orders, "units": units,
        "profit": (cents - cost) / 100,
        "margin": round((cents - cost) * 100 / cents, 2) if cents else None,
        "average": round(cents / orders / 100, 2) if orders else None,
    }
    facts = {**stats, "cost": cost / 100}
    spec = source_for(dataset)
    extras = {
        "cost": cost / 100,
        "cost_rate": round(cost * 100 / cents, 2) if cents else None,
        "unit_price": round(cents / units / 100, 2) if units else None,
        "basket": round(units / orders, 2) if orders else None,
        "profit_order": round((cents - cost) / orders / 100, 2) if orders else None,
    }
    stats.update({k: extras[k] for k in derived(spec)})
    for rule in spec.rules:
        stats[rule.key] = rule.compute(facts)
    return stats


def change(metric: str, value: float | None, before: float | None, dataset: str = "outdoor"):
    if value is None or before is None:
        return None
    if catalog_for(dataset)["metrics"][metric][1] == "%":
        return round(value - before, 2)
    return round((value - before) * 100 / before, 2) if before else None


def where_clause(filters, period):
    conditions = ["sold_on BETWEEN ? AND ?"]
    params = [d.isoformat() for d in period]
    for key in DIMENSIONS:
        values = filters.get(key)
        if values:
            conditions.append(f"{key} IN ({', '.join('?' for _ in values)})")
            params.extend(values)
    return " AND ".join(conditions), params


def query(cursor, mysql, plan, period, group, trace):
    where, params = where_clause(plan.filters, period)
    sql = (
        f"SELECT {GROUP_SQL[group]} AS bucket, SUM(paid_orders), SUM(units),\n"
        f"       SUM(sales_cents), SUM(cost_cents)\nFROM {source_for(plan.dataset).sql_source()}\n"
        f"WHERE {where}\nGROUP BY bucket ORDER BY bucket LIMIT 92"
    )
    if mysql:
        sql = sql.replace("?", "%s")
    cursor.execute(sql, tuple(params))
    trace.append({"sql": sql, "params": params})
    return {label: tuple(map(int, row)) for label, *row in cursor.fetchall()}


def peer(label, plan):
    if plan.group not in ("month", "day"):
        return label
    day = date.fromisoformat(label + "-01" if plan.group == "month" else label)
    if plan.compare == "yoy":
        return year_before(day).isoformat()[:len(label)]
    if plan.group == "month":
        return shift_month(day, -1).isoformat()[:7]
    return (day - timedelta(days=1)).isoformat()


def aggregate(groups, dataset):
    return measure(tuple(map(sum, zip(*groups.values()))), dataset) if groups else None


def bucket_dates(label, window):
    """给核对界面返回这个数据点真正覆盖的日期，包括首尾不满整月的情形。"""
    if len(label) == 10:
        return label, label
    first = date.fromisoformat(label + "-01")
    last = shift_month(first, 1) - timedelta(days=1)
    return max(first, window[0]).isoformat(), min(last, window[1]).isoformat()


def run_query(plan: Plan, session=None) -> dict:
    first = source_for(plan.dataset).first
    trace = []
    period = baseline_period(plan)
    # 合计按整个窗口环比；趋势图中每个点和它的上一个自然日或自然月比较。
    peers = period
    if plan.compare == "previous":
        if plan.group == "day":
            peers = plan.start - timedelta(days=1), plan.end - timedelta(days=1)
        elif plan.group == "month":
            peers = shift_month(plan.start, -1), plan.end.replace(day=1) - timedelta(days=1)
    with (nullcontext(session) if session is not None else reader(plan.dataset)) as (cursor, source):
        current = query(cursor, source == "mysql", plan, (plan.start, plan.end), plan.group, trace)
        earlier = {}
        previous = None
        if peers and peers[1] >= first and (peers[0] >= first or plan.group in ("month", "day")):
            earlier = query(cursor, source == "mysql", plan, peers, plan.group, trace)
        if period and period[0] >= first:
            overall = earlier if period == peers else query(cursor, source == "mysql", plan, period, "total", trace)
            previous = aggregate(overall, plan.dataset)
    total = aggregate(current, plan.dataset)
    rows = []
    metric = plan.metric
    for key, raw in current.items():
        stats = measure(raw, plan.dataset)
        match = peer(key, plan)
        prior_stats = measure(earlier[match], plan.dataset) if match in earlier else None
        if plan.group == "month" and plan.compare == "previous":
            month = date.fromisoformat(key + "-01")
            if month < plan.start or shift_month(month, 1) > plan.end + timedelta(days=1):
                prior_stats = None
        before = prior_stats[metric] if prior_stats else None
        value = stats[metric]
        share = None
        if metric in ("sales", "units", "orders", "profit") and total[metric]:
            share = round(value / total[metric] * 100, 2)
        row = {"label": key, "stats": stats, "previousStats": prior_stats, "value": value, "share": share,
               "before": before, "change": change(metric, value, before, plan.dataset)}
        if plan.group in ("day", "month"):
            row["dates"] = bucket_dates(key, (plan.start, plan.end))
            if before is not None:
                row["beforeDates"] = bucket_dates(match, peers)
        rows.append(row)

    if plan.group in DIMENSIONS or plan.sort != "default":
        field = "change" if plan.sort == "growth" else "value"
        sign = 1 if plan.sort == "asc" else -1
        rows.sort(key=lambda r: (r[field] is None, sign * (r[field] or 0)))
    return {
        "plan": plan, "source": source, "trace": trace,
        "total": total, "previous": previous, "period": period,
        "change": change(metric, total[metric], previous[metric], plan.dataset) if previous and total else None,
        "rows": rows[:plan.limit], "count": len(rows),
    }
