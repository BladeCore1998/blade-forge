"""只用已核对的聚合结果调度下一次只读查询。模型负责理解意图，执行期间不上传数据。"""
from dataclasses import dataclass, field
import re

from .relational_query import difference


def intent(question):
    if re.search("下滑|下降|风险|拖累|减少|下跌|变差|负增长", question):
        return "decline"
    if re.search("增长点|增长来源|拉动|增长最|增量来源|增长原因|贡献最大|增幅最|增量最", question):
        return "growth"
    if re.search("分布|结构|集中度|份额", question):
        return "mix"
    return "change"


def sequence(question, dimensions):
    """区别“按城市和品类交叉分组”与“先找城市，再拆该城市的品类”两种任务。"""
    parts = re.split("再按|接着|然后|随后|进一步|再看|再对|再将|再查|再分析|下钻|钻取|最后按|再拆", question)
    if len(parts) < 2:
        return ()
    found = []
    for part in parts:
        matches = [(part.find(word), -len(word), key) for key, words in dimensions.items()
                   for word in words if len(word) >= 2 and word in part]
        for _, _, key in sorted(matches):
            if key not in found:
                found.append(key)
                break
    return tuple(found) if len(found) > 1 else ()


def points(rows):
    return [dict(label=r["label"] if "label" in r else r["labels"][0], value=r["value"], before=r["before"])
            for r in rows]


def pretty(x, unit):
    return f"{x:,.2f}".rstrip("0").rstrip(".") + unit


def diff(row):
    return difference(row["value"], row["before"])


def key_point(rows, goal):
    usable = [p for p in rows if p["value"] is not None and p["label"] is not None]
    if not usable:
        return None
    compare = goal != "mix" and all(p["before"] is not None for p in usable)
    values = [(diff(p) if compare else p["value"], p) for p in usable]
    if compare and goal in ("growth", "decline"):
        sign = 1 if goal == "growth" else -1
        # 没有正向增长或负向拖累时保留实际方向，不能编造符合问题前提的结论。
        values = [(v, p) for v, p in values if v * sign > 0] or values
    value, item = max(values, key=lambda pair: abs(pair[0]) if compare else pair[0])
    weight = sum(abs(diff(p) if compare else p["value"]) for p in usable)
    return dict(item=item, compare=compare, impact=value, concentration=abs(value) / weight if weight else 0,
                count=len(usable))


def explain(signal, name, unit):
    label = signal["item"]["label"]
    value = signal["impact"]
    if not signal["compare"]:
        return f"「{label}」的{name}为 {pretty(value, unit)}。"
    if not value:
        return f"「{label}」的{name}与对比期持平。"
    direction = "增加" if value > 0 else "减少"
    return f"「{label}」的{name}{direction} {pretty(abs(value), ' 个百分点' if unit == '%' else unit)}。"


@dataclass
class Inquiry:
    name: str
    unit: str
    mode: str
    additive: bool
    events: list = field(default_factory=list)
    stop: str = ""
    next: list = field(default_factory=list)
    focus: dict = field(default_factory=dict)

    def record(self, kind, title, trigger, rows, *, name=None, unit=None, mode=None):
        data = points(rows)
        signal = key_point(data, mode or self.mode)
        if not signal:
            return None
        name = name or self.name
        unit = self.unit if unit is None else unit
        takeaway = explain(signal, name, unit)
        if kind == "trend":
            peak = max((r for r in data if r["value"] is not None), key=lambda r: r["value"])
            if peak["label"] != signal["item"]["label"]:
                takeaway += f"峰值在 {peak['label']}，为 {pretty(peak['value'], unit)}。"
        else:
            data.sort(key=lambda p: (p["value"] is None, -(p["value"] or 0)))
        self.events.append(dict(kind=kind, title=title, trigger=trigger, takeaway=takeaway, points=data,
                                name=name, unit=unit, highlight=signal["item"]["label"]))
        return signal

    def investigate(self, axes, fetch, *, requested=(), max_depth=2, route=()):
        """fetch(axis, path, parent, title) 每轮只执行选中的查询。path 为已核实的维度和值。"""
        axes = dict(axes)
        todo = list(axes)
        priority = [k for k in dict.fromkeys((*route, *requested)) if k in todo]
        todo = priority + [k for k in todo if k not in priority]
        candidates = []
        trigger = "从问题指定的维度开始核对。" if priority else "在可用分组中定位差异。"
        root = None
        path = {}
        while todo:
            key = todo.pop(0)
            title = "按" + axes[key] + "分析"
            rows = fetch(key, {}, None, title)
            signal = self.record("segment", title, trigger, rows)
            if not signal or signal["count"] < 2:
                trigger = f"{axes[key]}没有可比较的多个分组，改查其他维度。"
                continue
            signal["key"] = key
            candidates.append(signal)
            if route and key == route[0] and route[1] in todo:
                # 明确的串行任务，下一步的筛选值必须由本次结果给出。
                todo = [k for k in route[1:] if k in todo]
                break
            strong = self.additive and signal["concentration"] >= .65
            if strong and len(candidates) >= 2 and not any(k in priority for k in todo) and len(axes) > 3:
                # 变化集中时优先验证该组内部构成，避免穷举所有维度。
                break
            if not signal["compare"]:
                trigger = f"{axes[key]}按本期规模比较，继续检查分布。"
            elif signal["impact"] == 0:
                trigger = f"{axes[key]}各组持平，换一个维度查找波动。"
            elif self.additive:
                trigger = f"{axes[key]}最大一组占各组绝对变动之和的 {signal['concentration']:.1%}，继续交叉核对。"
            else:
                trigger = f"{axes[key]}的组间差异需用另一维度核对，避免加总比率或去重数。"

        def rank(s):
            wanted = ((self.mode != "decline" or s["impact"] < 0) and
                      (self.mode != "growth" or s["impact"] > 0))
            return s["compare"], wanted, abs(s["impact"])

        candidates.sort(key=rank, reverse=True)
        if not candidates:
            self.stop = "当前筛选范围没有更多可比较的分组。"
            return None
        root = current = candidates[0]
        self.focus = dict(axis=axes[current["key"]], label=current["item"]["label"],
                          finding=explain(current, self.name, self.unit))
        if current["compare"] and self.mode in ("decline", "growth") and not rank(current)[1]:
            self.stop = "可比组中没有发现符合指定方向的变动，已保留实际结果。"
            return root
        remaining = [s["key"] for s in candidates[1:]] + todo
        while remaining and len(path) < max_depth:
            if current["compare"] and current["impact"] == 0:
                self.stop = "可比分组均持平，停止拆分。"
                break
            label = current["item"]["label"]
            if not label or len(label) > 120:
                break
            path[current["key"]] = label
            key = remaining.pop(0)
            title = f"追查{' / '.join(path.values())}的{axes[key]}分布"
            trigger = explain(current, self.name, self.unit) + "在该范围内独立复算，再检查内部差异。"
            rows = fetch(key, dict(path), current["item"], title)
            nested = self.record("detail", title, trigger, rows)
            if not nested:
                self.stop = "该组没有足够的有效记录，停止细分。"
                break
            nested["key"] = key
            self.next = [f"复核{' / '.join(path.values())}中「{nested['item']['label']}」的业务记录，"
                         "确认分组口径及同期活动差异。"]
            if nested["count"] < 2:
                self.stop = "该范围仅有一个有效分组，进一步拆分无法补充对比证据。"
                break
            if not route and (not self.additive or nested["concentration"] < .65):
                self.stop = ("变动分散在多个分组，保留分布对比。" if self.additive and nested["compare"]
                             else "已在细分范围复算，分组结果不能直接累加归因。")
                break
            current = nested
        if not self.stop:
            self.stop = "已完成重点分组核对，达到本轮下钻深度。" if remaining else "本轮选定的分组已核对完毕。"
        return root

    def document(self):
        return dict(mode=self.mode, events=self.events, stop=self.stop, next=self.next, focus=self.focus)


def challenge(study, metrics, groups, read):
    """次指标与主指标反向变化时，定位异常分组并发起追加查询。"""
    if not study or not metrics or not metrics[0]["delta"]:
        return
    contrasts = [(i, m) for i, m in enumerate(metrics[1:], 1)
                 if m["delta"] and m["delta"] * metrics[0]["delta"] < 0]
    for index, m in contrasts:
        for key, axis, rows in groups:
            comparable = [(label, cells[index]) for label, cells in rows
                          if cells[index]["delta"] and cells[index]["delta"] * m["delta"] > 0]
            if len(rows) < 2 or not comparable:
                continue
            label, point = max(comparable, key=lambda p: abs(p[1]["delta"]))
            if not label or label == "未匹配" or len(label) > 120:
                continue
            detail = read(m["key"], key, label, point)
            if not detail:
                continue
            dimension, observations = detail
            probe = Inquiry(m["label"], m["unit"], "decline" if m["delta"] < 0 else "growth", False)
            trigger = (f"{metrics[0]['label']}与{m['label']}走势相反。{axis}中「{label}」的{m['label']}"
                       f"{'下降' if m['delta'] < 0 else '上升'} {pretty(abs(point['delta']), ' 个百分点' if m['unit'] == '%' else m['unit'])}，进一步核对。")
            hit = probe.record("contrast", f"复查{label}的{dimension}与{m['label']}", trigger, observations)
            if hit:
                probe.events[0]["takeaway"] = f"在{axis}「{label}」内，" + probe.events[0]["takeaway"]
                study["events"].extend(probe.events)
                study["next"].insert(0, f"重点核对「{label} / {hit['item']['label']}」的{m['label']}变化，区分结构变化与单项变动。")
                study["stop"] = "已复核反向变动指标的细分结果。分组差异仅说明相关性。"
                return
