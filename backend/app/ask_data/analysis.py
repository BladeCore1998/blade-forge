"""在一个只读快照中分析趋势、对比、维度和重点分组。"""
from contextlib import nullcontext

from .inquiry import Inquiry
from .data import reader, source_for
from .query import Plan, catalog_for, run_query, year_before
from .records import read_total

DIMENSIONS = ("region", "channel", "category")
ADDITIVE = {"orders", "sales", "units", "profit", "cost"}


def scope(plan):
    return plan.model_dump(mode="json", include={"dataset", "start", "end", "filters", "metric", "group", "compare"})


def amount(value, unit):
    if value is None:
        return "暂无数据"
    text = f"{abs(value):,.2f}".rstrip("0").rstrip(".")
    return ("-" if value < 0 else "") + text + unit


def factors(current, previous):
    # 以对称分解平分交互项，使用未四舍五入的客单价。
    a, b = previous["orders"], current["orders"]
    if not a or not b:
        return []
    x, y = previous["sales"] / a, current["sales"] / b
    volume = round((b - a) * (x + y) / 2, 2)
    ticket = round(current["sales"] - previous["sales"] - volume, 2)
    return [{"label": "订单量影响", "value": volume}, {"label": "客单价影响", "value": ticket}]


def analyze(plan: Plan, preferred=(), goal="change", route=(), *, collect=None, session=None):
    spec = source_for(plan.dataset)
    if plan.compare == "none":
        plan = plan.model_copy(update={"compare": "yoy" if year_before(plan.start) >= spec.first else "previous"})
    catalog = catalog_for(plan.dataset)
    metric = plan.metric
    name, unit, _ = catalog["metrics"][metric]
    diff_unit = " 个百分点" if unit == "%" else unit
    steps, notes, checks = [], [], []
    cache = {}
    available = [k for k in dict.fromkeys((*preferred, plan.group, *DIMENSIONS))
                 if k in DIMENSIONS and len(plan.filters.get(k, spec.dimensions[k])) > 1]
    additive = metric in ADDITIVE
    inquiry = Inquiry(name, unit, goal, additive)
    with (nullcontext(session) if session is not None else reader(plan.dataset)) as session:
        main = run_query(plan, session)
        total, previous = main["total"], main["previous"]
        report = {"steps": steps, "notes": notes, "factors": [], "headline": "", "next": [],
                  "checked": False, "checks": 0}
        if not total or total[metric] is None:
            report["headline"] = "缺少有效指标值，请调整分析条件。"
            return main, report
        if plan.limit is None and plan.sort == "default":
            cache[plan.group] = main
        before = previous[metric] if previous else None
        diff = round(total[metric] - before, 2) if before is not None else None
        period = "同比" if plan.compare == "yoy" else "环比"
        if diff is None:
            notes.append("没有完整可比基期，仅分析本期规模与分布。")
        if not additive:
            notes.append("各组比率或均值按各自合计计算，组间变化不可直接相加。")
        if plan.limit:
            notes.append("原查询保留排名限制，分析使用全部符合条件的分组。")

        def get(group, filters=None):
            if filters is None and group in cache:
                return cache[group]
            args = {**scope(plan), "group": group, "filters": plan.filters if filters is None else filters}
            item = run_query(Plan(**args), session)
            main["trace"].extend(item["trace"])
            if filters is None:
                checks.append(item["total"] == total and item["previous"] == previous)
                cache[group] = item
            return item

        def inspect(result, title, timeline=False):
            rows = [row for row in result["rows"] if row["value"] is not None]
            if not rows:
                return None
            usable = [r for r in rows if r["before"] is not None]
            changes = len(usable) == len(rows) and diff is not None
            if changes:
                ranked = sorted(rows, key=lambda r: -abs(r["value"] - r["before"]))
            else:
                ranked = sorted(rows, key=lambda r: -r["value"])
            lead = ranked[0]
            delta = round(lead["value"] - lead["before"], 2) if changes else None
            if changes:
                statement = f"{lead['label']}变动最大，{period}{'增加' if delta > 0 else '减少'} {amount(abs(delta), diff_unit)}。"
                if delta == 0:
                    statement = f"各组{name}均与对比期持平。"
            else:
                statement = f"{lead['label']}的{name}最高，为 {amount(lead['value'], unit)}。"
            if timeline:
                peak = max(rows, key=lambda r: r["value"])
                statement = f"峰值出现在 {peak['label']}，为 {amount(peak['value'], unit)}。" + (statement if changes else "")
            steps.append({"title": title, "text": statement, "plan": scope(result["plan"]),
                          "rows": [{k: row[k] for k in ("label", "value", "before", "change")} for row in ranked[:3]]})
            return (abs(delta) if changes else abs(lead["value"]), lead, changes)

        # 独立按合计查询来核对分组汇总。不把排名截取后的子集当成总体。
        count, verified = read_total(plan, session, (plan.start, plan.end), main["trace"])
        checks.append(verified == total)
        if previous:
            _, verified = read_total(plan, session, main["period"], main["trace"])
            checks.append(verified == previous)
        level = f"{name} {amount(total[metric], unit)}"
        if diff is not None:
            level += f"，{period}变化 {amount(diff, diff_unit)}"
        steps.append({"title": "核实总量", "text": f"匹配 {count:,} 条记录。{level}。", "plan": {**scope(plan), "group": "total"}})
        if plan.start != plan.end:
            trend_group = "day" if (plan.end - plan.start).days < 62 else "month"
            trend = get(trend_group)
            inspect(trend, "识别趋势", True)
            inquiry.record("trend", "时间走势", "总量核对后，用完整日期序列检查峰值和波动。", trend["rows"])
        if metric == "sales" and previous:
            report["factors"] = factors(total, previous)
            if report["factors"]:
                checks.append(abs(sum(entry["value"] for entry in report["factors"]) - diff) < .005)
                steps.append({"title": "拆解量价", "text": "按订单量和客单价拆分金额变化，两项影响之和等于总差额。"})
        def probe(group, path, parent, title):
            filters = {**plan.filters, **{k: [v] for k, v in path.items()}} if path else None
            subset = get(group, filters)
            if parent:
                checks.append(bool(subset["total"]) and subset["total"][metric] == parent["value"])
                if parent["before"] is not None:
                    checks.append(bool(subset["previous"]) and subset["previous"][metric] == parent["before"])
            if not all(checks):
                return []
            inspect(subset, title)
            return subset["rows"]

        report["headline"] = level + "。"
        choice = inquiry.investigate({k: catalog["groups"][k] for k in available}, probe,
                                     requested=(*preferred, plan.group), route=route) if all(checks) else None
        if choice:
            label = choice["item"]["label"]
            delta = choice["impact"]
            if choice["compare"] and delta:
                message = f"重点分组为{label}，差额 {amount(delta, diff_unit)}"
                if additive and diff and delta * diff > 0:
                    message += f"，占整体净变动的 {delta / diff:.2%}"
                report["headline"] += message + "。"
            elif not choice["compare"]:
                report["headline"] += f"可优先查看{catalog['groups'][choice['key']]}中的{label}。"
            notes.append("不同维度相互重叠，贡献不跨维度求和。净变动可能受其他组抵消。")
            report["next"].extend(inquiry.next)
        if report["factors"]:
            driver = max(report["factors"], key=lambda r: abs(r["value"]))
            report["next"].append("优先检查订单转化和履约记录。" if driver["label"] == "订单量影响"
                                  else "优先核对定价、折扣和商品组合。")
        report["checked"] = bool(checks) and all(checks)
        report["checks"] = len(checks)
        if report["checked"]:
            report["study"] = inquiry.document()
        if collect is not None and report["checked"]:
            collect.update({key: item["rows"] for key, item in cache.items() if key in DIMENSIONS})
        if not report["checked"]:
            report["headline"] = "分组与合计不一致，请先核对源表。"
            report["steps"], report["factors"], report["next"] = [], [], []
        return main, report
