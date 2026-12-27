"""同一快照内按指标各自的统计粒度计算，再按真实分组键对齐。"""
from collections import defaultdict
from time import monotonic
from .analysis import analyze as analyze_topic, factors
from .data import reader
from .inquiry import challenge
from .query import catalog_for, run_query
from .relational_agent import analyze as analyze_relations, candidates
from .relational_query import AGGS, RelPlan, Run, change, difference, validate
from .schema_graph import Ambiguous


def cell(value, before, unit):
    delta = difference(value, before)
    rate = delta if unit == "%" else change(value, before)
    return {"value": value, "before": before, "change": rate, "delta": delta}


def metric(key, label, unit, formula, value, before):
    return dict(key=key, label=label, unit=unit, formula=formula, **cell(value, before, unit))


def text(value, unit):
    if value is None:
        return "缺少数据"
    return f"{value:,.2f}".rstrip("0").rstrip(".") + unit


def drivers(metrics):
    """用同一口径下未舍入的金额与订单数做量价分解，避免将相关性解释为原因。"""
    by_key = {m["key"]: m for m in metrics}
    sales = by_key.get("sales") or by_key.get("sum@bf_ask_rel_lines.line_amount")
    orders = by_key.get("orders") or by_key.get("distinct@bf_ask_rel_orders.order_id")
    if not sales or not orders or not orders["value"] or not orders["before"] or sales["delta"] is None:
        return None
    def at(t):
        return {"sales": sales[t], "orders": orders[t]}
    volume, ticket = factors(at("value"), at("before"))
    if abs(volume["value"] + ticket["value"] - sales["delta"]) > .005:
        return None
    return (f"{sales['label']}净变化 {sales['delta']:+,.2f} 元。按量价对称分解，"
            f"订单量变化贡献 {volume['value']:+,.2f} 元，客单价变化贡献 {ticket['value']:+,.2f} 元。")


def summarize(metrics, rows, scans, *, deep):
    """比较同口径的增长方向；比率差值使用百分点，禁止跨指标相加。"""
    insights = []
    usable = [m for m in metrics if m["delta"] is not None]
    up = [m["label"] for m in usable if m["delta"] > 0]
    down = [m["label"] for m in usable if m["delta"] < 0]
    split = drivers(metrics)
    if split:
        insights.append(split)
    if up and down:
        insights.append("、".join(up) + "上升，" + "、".join(down) + "下降。")
    elif usable:
        if len(up) == len(metrics) or len(down) == len(metrics):
            insights.append(f"{len(metrics)} 项指标均较对比期{'上升' if up else '下降'}。")
        rates = [m for m in usable if m["unit"] != "%" and m["change"] is not None and m["before"] > 0]
        if len(rates) > 1:
            high, low = max(rates, key=lambda m: m["change"]), min(rates, key=lambda m: m["change"])
            gap = high["change"] - low["change"]
            if gap > .01:
                insights.append(f"{high['label']}增速比{low['label']}高 {gap:.2f} 个百分点。")
    if deep:
        for idx, m in enumerate(metrics):
            items = [(name, group, cells[idx]) for name, series in scans for group, cells in series
                     if len(series) > 1 and cells[idx]["value"] is not None]
            if not items:
                continue
            comparable = [r for r in items if r[2]["delta"] is not None]
            if comparable:
                dimension, group, point = max(comparable, key=lambda r: abs(r[2]["delta"]))
                diff = point["delta"]
                if not diff:
                    continue
                cause = ("增加 " if diff > 0 else "减少 ") + text(abs(diff), " 个百分点" if m["unit"] == "%" else m["unit"])
                insights.append(f"在可比的分组中，{dimension}「{group}」的{m['label']}变动最大，{cause}。")
            else:
                dimension, group, point = max(items, key=lambda r: r[2]["value"])
                insights.append(f"{dimension}「{group}」的{m['label']}最高，为 {text(point['value'], m['unit'])}。")
        if not usable:
            insights.append("缺少完整的可比基期，本次只比较本期分布。")
    return dict(metrics=metrics, rows=[dict(label=k, cells=v) for k, v in rows], insights=insights)


def topic_metrics(plan, keys, deep, priority, goal="change", route=()):
    with reader(plan.dataset) as session:
        return topic_snapshot(plan, keys, deep, priority, goal, session, route)


def topic_snapshot(plan, keys, deep, priority, goal, session, route):
    collected = {}
    if deep:
        result, report = analyze_topic(plan, priority, goal, route, collect=collected, session=session)
        plan = result["plan"]
    else:
        result, report = run_query(plan, session), None
    if not result["total"]:
        return {"result": None, "clarification": "该范围内没有记录，请调整查询条件。"}
    catalog = catalog_for(plan.dataset)
    group = catalog["groups"][plan.group]
    metrics = [metric(k, *catalog["metrics"][k], result["total"][k], (result["previous"] or {}).get(k)) for k in keys]

    def series(rows):
        return [(row["label"], [cell(row["stats"][k], (row["previousStats"] or {}).get(k), m["unit"])
                 for k, m in zip(keys, metrics)]) for row in rows]

    rows = series(result["rows"]) if plan.group != "total" else []
    scans = [(catalog["groups"][k], series(v)) for k, v in collected.items()]
    matrix = summarize(metrics, rows, scans or [(group, rows)], deep=deep)
    if report and not report["checked"]:
        matrix["insights"] = ["合计未通过独立核对，暂不提供结论。"]
    elif report:
        def read(key, axis, label, point):
            other = next((k for k in collected if k != axis and len(collected[k]) > 1), None)
            if not other:
                return None
            target = plan.model_copy(update=dict(metric=key, group=other, filters={**plan.filters, axis: [label]},
                                                  limit=None, sort="default"))
            sub = run_query(target, session)
            result["trace"].extend(sub["trace"])
            if (not sub["total"] or not sub["previous"] or sub["total"][key] != point["value"]
                    or sub["previous"][key] != point["before"]):
                raise Ambiguous("反向变化分组复算不一致，已停止分析。")
            report["checks"] += 1
            return catalog["groups"][other], sub["rows"]

        challenge(report["study"], metrics, [(k, catalog["groups"][k], series(v)) for k, v in collected.items()], read)
    matrix["group"] = group
    matrix["count"] = result["count"] if rows else 0
    return dict(result=result, report=report, matrix=matrix, insights=matrix["insights"])


def ref_key(plan):
    return plan.aggregation + "@" + plan.measure


def from_key(base, key):
    agg, _, column = key.partition("@")
    return RelPlan(**{**base.model_dump(), "aggregation": agg, "measure": column})


def describe(graph, plan):
    c = graph.column(plan.measure)
    agg = plan.aggregation
    if agg == "ticket":
        return "客单价", "元", "筛选后明细销售额合计 ÷ 去重订单数"
    if agg == "margin":
        return "毛利率", "%", "毛利额合计 ÷ 销售额合计 × 100%"
    if agg == "distinct":
        name = next((a for a in c.aliases if a.endswith(("数", "量"))), c.label + "去重数")
        unit = {"bf_ask_rel_orders.order_id": "笔", "bf_ask_rel_customers.customer_id": "人"}.get(c.id, "个")
        return name, unit, c.id + " 去重计数"
    if agg == "count":
        return graph.tables[c.table].label + "记录数", "条", c.table + " 匹配行数"
    return (c.label if agg == "sum" else AGGS[agg] + c.label), c.unit, c.id + " · " + AGGS[agg]


def relation_metrics(graph, cursor, decision, keys, deep, goal="change", route=()):
    started = monotonic()
    # 在读取任何业务记录前验证所有指标与用户指定维度之间的路径。
    primary = graph.column(decision.plan.measure)
    for key in keys:
        sub = from_key(decision.plan, key)
        graph.route(primary.table, graph.column(sub.measure).table, reverse=True)
        validate(graph, sub)
    collected = {}
    result = analyze_relations(graph, cursor, decision, deep, collect=collected, goal=goal, route=route)
    plan = result["plan"]
    if len(keys) < 2:
        return result, None
    groups = tuple(plan.groups)
    supported = [groups] if groups else []
    if deep:
        for group in collected:
            if group in supported or len(group) != 1 or graph.column(group[0]).role != "dimension":
                continue
            try:
                for key in keys:
                    validate(graph, from_key(plan, key).model_copy(update={"groups": list(group)}))
            except Ambiguous:
                continue
            supported.append(group)
            if len(supported) >= 2:
                break
    all_metrics = [metric(keys[0], *describe(graph, plan), result["total"], result["previous"])]
    aligned = {g: {tuple(r["labels"]): [cell(r["value"], r["before"], all_metrics[0]["unit"])]
              for r in collected[g]} for g in supported}
    window, baseline = result["window"], result["baseline"]
    batches = defaultdict(list)
    indexed = {}
    for key in keys[1:]:
        sub = from_key(plan, key)
        batches[graph.column(sub.measure).table, sub.aggregation == "distinct"].append((key, sub))
    for pack in batches.values():
        # 分批限制单条 SQL 的宽度，不截断用户请求的指标。
        for offset in range(0, len(pack), 32):
            chunk = pack[offset:offset + 32]
            run = Run(graph, cursor, batch=tuple(sub for _, sub in chunk))
            for key, sub in chunk:
                indexed[key] = sub, run
    for key in keys[1:]:
        if monotonic() - started > 35:
            raise Ambiguous("本轮查询耗时较长，请缩小日期或筛选范围后重试。未返回不完整的合计。")
        sub, run = indexed[key]
        name, unit, formula = describe(graph, sub)
        now = run.total(sub, window, name + "合计")
        old = run.total(sub, baseline, name + "对比期") if baseline else (None, 0)
        all_metrics.append(metric(key, name, unit, formula, now[0] if now[1] else None, old[0] if old[1] else None))
        for g in supported:
            rows = run.breakdown(sub, name + "分组", g, window, baseline, now, old)
            by_label = {tuple(r["labels"]): cell(r["value"], r["before"], unit) for r in rows}
            for label in by_label.keys() - aligned[g].keys():
                aligned[g][label] = [cell(None, None, "") for _ in all_metrics[:-1]]
            for label, data in aligned[g].items():
                data.append(by_label.get(label, cell(None, None, unit)))
        result["checks"] += run.checks
        result["trace"].extend(run.trace)
        run.checks = 0
        run.trace.clear()
        result["links"].extend(e.describe() for e in run.links if e.describe() not in result["links"])

    def group_name(group):
        return " / ".join(graph.column(k).label for k in group)

    def series(group):
        return [(" / ".join(v or "未匹配" for v in labels), cells) for labels, cells in aligned[group].items()]

    scans = [(group_name(g), series(g)) for g in supported]
    table_group = supported[0] if supported else ()
    rows = series(table_group)[:plan.limit] if table_group else []
    matrix = summarize(all_metrics, rows, scans, deep=deep)
    matrix["group"] = group_name(table_group) or "合计"
    matrix["count"] = len(aligned[table_group]) if table_group else 0
    if deep and len(plan.filters) < 8:
        def read(key, axis, label, point):
            sub = from_key(plan, key).model_copy(update={"filters": {**plan.filters, axis: label}})
            possible = candidates(graph, sub, decision.priority)
            if not possible:
                return None
            extra = Run(graph, cursor)
            now = extra.total(sub, window, "复核反向指标")
            old = extra.total(sub, baseline, "复核反向指标基期")
            if now[0] != point["value"] or old[0] != point["before"]:
                raise Ambiguous("反向变化分组复算不一致，已停止分析。")
            other = possible[0]
            try:
                detail = extra.breakdown(sub, "追查反向指标", [other], window, baseline, now, old)
            except Ambiguous as exc:
                if "超过 300" not in str(exc):
                    raise
                result["notes"].append("反向指标分组过多，已跳过细分。")
                detail = []
            result["checks"] += extra.checks + 1
            result["trace"].extend(extra.trace)
            result["links"].extend(e.describe() for e in extra.links if e.describe() not in result["links"])
            return graph.column(other).label, detail

        challenge(result["study"], all_metrics, [(g[0], group_name(g), series(g)) for g in supported
                  if len(g) == 1 and graph.column(g[0]).role == "dimension"], read)
    if any(p.startswith(("distinct@", "ticket@")) for p in keys):
        result["notes"].append("订单、客户按所选范围去重。跨品类的订单可出现于多行，总计独立计算。")
    return result, matrix
