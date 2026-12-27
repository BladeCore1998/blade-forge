"""统一问数入口。先在本地匹配业务范围，再向获准的规划器提供该范围的字典。"""
from collections import defaultdict
from os import getenv
import re

from pydantic import Field, ValidationError

from .agent import Question, answer
from .data import active_sources, read_session, retry_read
from .inquiry import intent, sequence
from .multi import from_key, ref_key, relation_metrics
from .query import catalog_for
from .relational_agent import DEEP, RelRequest, decide
from .relational_query import LINE_AMOUNT, RelPlan, validate
from .relations import access, scan
from .schema_graph import Ambiguous, DEMOS, inspect

TOPICS = {
    "coffee": ("咖啡", "饮品", "杯数", "多少杯"),
    "cinema": ("影院", "电影", "影片", "票房", "售票", "观影"),
    "books": ("书店", "图书", "书籍", "册数", "多少本"),
    "outdoor": ("户外", "露营", "冲锋衣", "睡袋", "徒步鞋", "帐篷"),
    "rides": ("骑行", "骑车", "车费", "单车", "站点", "车型"),
    "bakery": ("烘焙", "面包店"),
}
SHOP = ("连锁零售", "零售订单", "零售明细", "订单明细", "商城订单")
COMMON = {"渠道", "销售渠道", "区域", "大区", "品类", "商品", "商品分类", "类别", "门店", "销量", "营业额",
          "销售额", "销售量", "收入", "订单量", "订单数", "毛利", "利润", "毛利额", "毛利率", "客单价",
          "成交笔数", "实收额", "销售金额", "件数", "售出数量", "实收金额", "成本", "成本率", "单均毛利",
          "每单件数", "件均价"}
SYNONYMS = {
    "sales": ("销售额", "销售收入", "营收", "营业额", "收入", "销售金额", "成交额", "gmv", "流水", "卖了多少钱"),
    "units": ("销量", "销售量", "件数", "售出数量", "多少件", "多少杯", "多少张", "多少册", "多少本"),
    "orders": ("订单量", "订单数", "成交笔数", "单量", "订单笔数", "多少单", "几单", "多少笔订单"),
    "average": ("客单价", "平均每单", "单均金额", "每单平均"),
    "profit": ("毛利", "毛利额", "利润"), "margin": ("毛利率", "利润率"),
}
ADD = re.compile("增加指标|再加|加上|还要|再看一下|以及之前|同时看|补充|追加|也看|还有|也要")
OVERVIEW = re.compile("经营概况|经营概览|经营情况|经营表现|经营怎么样|业务概况|核心指标|整体表现|自主分析|整体分析")
ALL = re.compile(r"(?:全部|全量|所有|全套|全部可用|所有可用)(?:的)?指标|全指标")
REPORT = re.compile("图文|分析报告|经营报告|研究报告|数据报告|生成.{0,6}报告|自主分析|复盘|深度分析|全面分析|诊断|归因")
REPLAY = re.compile(r"^(?:请|帮我|给我|来|基于上轮结果|基于上轮|根据上面|生成|输出|做|一份|完整|详细|的|图文|并茂|深度|分析|经营|数据|[ ，,。])*(?:报告|复盘)[。！! ]*$")


class AgentRequest(Question):
    automatic: bool | None = None
    relationContext: RelPlan | None = None
    priorMetrics: list[str] = Field(default_factory=list)
    direct: RelPlan | None = None
    measures: list[str] = Field(default_factory=list)
    focus: str | None = Field(default=None, max_length=64)


def named_source(request):
    q = request.question.lower()
    datasets = active_sources.get()
    if request.focus or request.direct:
        return None, ["指定字段范围"]
    explicit = [k for k, spec in datasets.items() if spec.name.lower() in q]
    if any(w in q for w in SHOP):
        explicit.append(None)
    strong = [k for k in datasets if any(word in q for word in TOPICS.get(k, ()))]
    if len(set(explicit + strong)) > 1:
        raise Ambiguous("问题涉及多个独立业务库，无法按同一批订单合并。请指定一个业务范围。")
    if explicit or strong:
        k = (explicit or strong)[0]
        return k, [datasets[k].name if k else "连锁零售"]


def choose(request, graph):
    """仅有通用指标时沿用当前范围，绝不拼接独立业务表。"""
    q = request.question.lower()
    datasets = active_sources.get()
    signals = defaultdict(dict)

    def add(key, word, points):
        if word and len(word) >= 2 and word.lower() in q and word not in COMMON:
            signals[key][word] = max(points, signals[key].get(word, 0))

    for k, spec in datasets.items():
        catalog = catalog_for(k)
        for word in (spec.region, spec.category):
            add(k, word, 2 if word == "城市" else 4)
        for name, _, _ in catalog["metrics"].values():
            add(k, name, 6)
        for words in catalog["aliases"].values():
            for word in words:
                add(k, word, 6)
        for values in spec.dimensions.values():
            for word in values:
                add(k, word, 4)
    if graph:
        for col in graph.columns():
            if col.table not in DEMOS and any(t.table == col.table for t in datasets.values()):
                continue
            for word in [col.label, col.name, *col.aliases]:
                add(None, word, 7 if word == "城市" or col.role == "measure" else 6)
            for value in col.values:
                add(None, value, 6)
        for word in ("会员", "客户", "订单总额", "订单金额", "运费", "品牌", "用户数"):
            add(None, word, 8)
        for t in graph.tables.values():
            add(None, t.name, 20)
    prev = None if request.relationContext else request.dataset
    # “各门店”明确要求分组。山野户外中的“门店”只是渠道的一个取值。
    if graph and re.search(r"各(?:个|家)?门店|每(?:个|家)?门店|按门店|哪家门店|门店排名", q):
        if prev and datasets[prev].region == "门店":
            signals[prev]["门店分组"] = 7
        elif any(c.role == "dimension" and c.label == "门店" for c in graph.columns()):
            signals[None]["门店分组"] = 7
    if not signals:
        return prev, ["沿用上轮范围" if request.context or request.relationContext else "默认参考范围"]
    # 重叠地名和渠道（如华东、小程序）优先在当前范围解析。
    shared = set(signals.get(prev, ()))
    scores = {k: sum(points if k == prev or w not in shared else min(points, signals[prev][w])
                     for w, points in values.items()) for k, values in signals.items()}
    candidates = [k for k in scores if scores[k] == max(scores.values())]
    if len(candidates) > 1 and prev not in candidates:
        raise Ambiguous("有多个业务范围匹配，请补充业务名或点击数据源后再问。")
    best = prev if prev in candidates else candidates[0]
    return best, sorted(signals[best], key=len, reverse=True)[:4]


def matches(question, words):
    """顺序保留，长词优先。‘毛利率’不额外选择‘毛利’。"""
    q = question.lower()
    names = defaultdict(set)
    for word, key in words:
        if word and word.lower() in q:
            names[word.lower()].add(key)
    if not names:
        return [], question
    terms = re.compile("|".join(re.escape(w) for w in sorted(names, key=len, reverse=True)), re.I)
    keys = []
    for match in terms.finditer(q):
        name = match[0]
        if len(names[name]) != 1:
            raise Ambiguous(f"「{name}」有多个对应字段，请指定表名或通过库表字典选择")
        key = next(iter(names[name]))
        if key not in keys:
            keys.append(key)
    first = terms.search(q)
    tail = terms.sub("", question[first.end():])
    tail = re.sub(r"^(?:\s|[、，,和与及]|以及|还有|同时|并且|加上)+", "", tail)
    return keys, (question[:first.start()], tail)


def scope_text(rest, label):
    if isinstance(rest, tuple):
        return rest[0] + label + rest[1]
    return rest + label


def combine(keys, prior, q):
    if not keys or ADD.search(q):
        keys = list(dict.fromkeys([*prior, *keys]))
    return list(dict.fromkeys(keys))


def topic(request, dataset, signals, deep, private):
    cat = catalog_for(dataset)
    q = request.question
    same = request.dataset == dataset and request.context and not request.relationContext
    context = request.context if same else None
    dictionary = {w: k for k, ws in SYNONYMS.items() for w in ws}
    for k, (name, _, _) in cat["metrics"].items():
        for w in [name, *cat["aliases"].get(k, [])]:
            dictionary[w] = k
    keys, rest = matches(q, dictionary.items())
    if ALL.search(q):
        keys = list(dict.fromkeys([*keys, *cat["metrics"]]))
    prior = request.priorMetrics or ([context.metric] if context else [])
    keys = combine(keys, prior if same else [], q)
    if any(key not in cat["metrics"] for key in keys):
        raise Ambiguous("指标不在当前业务字典内，请重新提问")
    if context and REPLAY.fullmatch(q):
        if len(keys) > 1:
            from .multi import topic_metrics
            result = retry_read(topic_metrics, context, keys, True, ())
        else:
            from .analysis import analyze
            data, report = retry_read(analyze, context)
            result = dict(result=data, report=report, insights=[])
        return dict(engine="direct", fallback=False, **result,
                    routing=dict(name=cat["name"], signals=["沿用上轮范围"], tables=[active_sources.get()[dataset].table]))
    if len(keys) > 1:
        # 仅用第一指标规划公共范围，所有指标使用同一次事实表聚合。
        q = ALL.sub("", scope_text(rest, cat["metrics"][keys[0]][0]))
    elif not keys and (OVERVIEW.search(q) or REPORT.search(q)):
        keys = ["sales", "orders", "average", "margin"]
        q += cat["metrics"]["sales"][0]
        deep = True
    mode = "local" if private else request.mode
    reply = answer(Question(question=q, dataset=dataset, context=context, mode=mode), deep=deep or
                   (len(keys) > 1 and bool(DEEP.search(q))), metrics=keys)
    reply["routing"] = dict(name=cat["name"], signals=signals, tables=[active_sources.get()[dataset].table])
    return reply


def relation_words(graph):
    for c in graph.columns():
        if c.role not in ("measure", "key") or (c.role == "key" and not c.primary):
            continue
        default = "distinct" if c.role == "key" else "sum"
        names = [c.id, c.name, c.label, *c.aliases]
        if c.primary and len(graph.tables[c.table].pk) == 1:
            names.extend([graph.tables[c.table].label + "数", graph.tables[c.table].label + "量"])
        for word in names:
            yield word, default + "@" + c.id
            if c.role == "measure":
                for label, agg in (("平均", "avg"), ("均值", "avg"), ("最大值", "max"),
                                   ("最小值", "min"), ("最大", "max"), ("最小", "min")):
                    yield label + word, agg + "@" + c.id
                    if label not in ("最大", "最小"):
                        yield word + label, agg + "@" + c.id
                        yield word + "的" + label, agg + "@" + c.id
    if LINE_AMOUNT.partition(".")[0] in graph.tables:
        for key, words in {"margin": SYNONYMS["margin"], "ticket": SYNONYMS["average"],
                           "sum": SYNONYMS["sales"]}.items():
            for word in words:
                yield word, key + "@" + LINE_AMOUNT
        for word in SYNONYMS["orders"]:
            yield word, "distinct@bf_ask_rel_orders.order_id"
        for word in SYNONYMS["units"]:
            yield word, "sum@bf_ask_rel_lines.quantity"


def relation(request, graph, signals, deep, private):
    q = request.question
    for word in SHOP:
        q = q.replace(word, "")
    prior = request.relationContext if "重新查询" not in q else None
    replay = prior if prior and REPLAY.fullmatch(q) else None
    auto_keys = set()
    route = sequence(q, {c.id: [c.label, c.id, *c.aliases] for c in graph.columns() if c.role == "dimension"})
    if request.direct:
        keys = list(dict.fromkeys([ref_key(request.direct), *request.measures]))
    else:
        keys, rest = matches(q, relation_words(graph))
        if ALL.search(q):
            root = (keys[0].partition("@")[2].partition(".")[0] if keys else
                    prior.measure.partition(".")[0] if prior else request.focus)
            if not root and set(graph.tables) <= DEMOS:
                root = LINE_AMOUNT.partition(".")[0]
            if not root:
                candidates = {c.table for c in graph.columns() if c.role == "measure"}
                if len(candidates) != 1:
                    raise Ambiguous("请指定一个表或主指标，以确定全部指标所属的业务范围。")
                root = candidates.pop()
            connected = graph.focus(root)
            if root in DEMOS:
                extras = ["sum@" + LINE_AMOUNT, "distinct@bf_ask_rel_orders.order_id",
                          "sum@bf_ask_rel_lines.quantity", "sum@bf_ask_rel_lines.gross_profit",
                          "margin@" + LINE_AMOUNT, "ticket@" + LINE_AMOUNT,
                          "distinct@bf_ask_rel_customers.customer_id", "distinct@bf_ask_rel_products.product_id",
                          "sum@bf_ask_rel_orders.freight", "sum@bf_ask_rel_orders.paid_total"]
            else:
                extras = ["sum@" + c.id for c in connected.columns() if c.role == "measure"]
            auto_keys = set(extras) - set(keys)
            keys = list(dict.fromkeys([*keys, *extras]))
        if not keys and not prior and (OVERVIEW.search(q) or REPORT.search(q)) and LINE_AMOUNT.partition(".")[0] in graph.tables:
            keys = ["sum@" + LINE_AMOUNT, "distinct@bf_ask_rel_orders.order_id",
                    "ticket@" + LINE_AMOUNT, "margin@" + LINE_AMOUNT]
            deep = True
        keys = combine(keys, (request.priorMetrics or [ref_key(prior)]) if prior else [], q)
        if keys:
            # 重写为同义主指标，使本地与模型使用同一组分组、筛选与时间。
            op, _, ident = keys[0].partition("@")
            col = graph.column(ident)
            if len(keys) > 1 or op in ("margin", "ticket") or isinstance(rest, tuple):
                label = col.aliases[0] if col.primary and col.aliases else col.label
                if col.id.lower() in q.lower():
                    label = col.id
                q = ALL.sub("", scope_text(rest, label))
    for key in keys:
        agg, _, ident = key.partition("@")
        graph.column(ident)
        RelPlan(measure=ident, aggregation=agg)
    primary = request.direct or prior
    if primary and primary.measure.partition(".")[0] not in graph.tables:
        raise Ambiguous("表范围已变化，请重新提问")
    decision, engine, fallback = decide(graph, RelRequest(question=q, context=prior, plan=request.direct or replay,
                                                        mode=request.mode), private)
    if keys:
        decision.plan = from_key(decision.plan, keys[0])
    else:
        keys = [ref_key(decision.plan)]
    if len(keys) == 1 and decision.measures:
        keys = list(dict.fromkeys([*keys, *decision.measures]))
    if route:
        decision.plan = decision.plan.model_copy(update={"groups": [route[0]]})
        for axis in route:
            validate(graph, decision.plan.model_copy(update={"groups": [axis]}))
    skipped = []
    if auto_keys:
        for key in list(keys[1:]):
            if key not in auto_keys:
                continue
            try:
                validate(graph, from_key(decision.plan, key))
            except Ambiguous:
                skipped.append(graph.column(key.partition("@")[2]).label)
                keys.remove(key)

    def execute():
        # 规划期间不占用数据库连接；执行时复查每个字段与关联路径。
        with read_session() as (cursor, _):
            current = inspect(cursor, private).focus(request.focus)
            goal = intent(request.question)
            if goal == "change" and decision.objective:
                goal = decision.objective
            result, matrix = relation_metrics(current, cursor, decision, keys, deep or bool(route or DEEP.search(q)), goal, route)
            if skipped:
                result["notes"].append("以下指标无法按所选维度可靠汇总，已从自动选取中跳过 " + "、".join(skipped) + "。")
            used = {decision.plan.measure.partition(".")[0], *(k.partition("@")[2].partition(".")[0] for k in keys)}
            for link in result["links"]:
                used.update([link["child"], link["parent"]])
            tables = [t for t in current.describe()["tables"] if t["name"] in used]
            title = "连锁零售" if used <= DEMOS else "、".join(t["label"] for t in tables)
            result.update(engine=engine, fallback=fallback)
            return dict(engine=engine, fallback=fallback, result=None, relation=result, matrix=matrix,
                        tables=tables, routing=dict(name=title, signals=signals, tables=sorted(used)))
    return retry_read(execute)


def dispatch(request: AgentRequest, response, authorization, deep=False):
    deep = deep or bool(REPORT.search(request.question)) or "分析" in request.question
    private = bool(authorization)
    if private:
        access(response, authorization)
    automatic = request.automatic if request.automatic is not None else "dataset" not in request.model_fields_set
    enabled = getenv("ASK_REGISTRY") == "1" and getenv("ASK_TEST_FIXTURE") != "1"
    try:
        if request.context and request.relationContext:
            raise Ambiguous("一次只能继承一个业务范围的条件")
        if not automatic and not request.direct and not request.relationContext:
            return topic(request, request.dataset, ["指定范围"], deep, private)
        named = named_source(request)
        if named and named[0]:
            return topic(request, *named, deep, private)
        graph = retry_read(scan, private).focus(request.focus) if enabled else None
        dataset, signals = named or choose(request, graph)
        if dataset is not None:
            return topic(request, dataset, signals, deep, private)
        if graph is None:
            raise Ambiguous("此问题需要关联业务表，请启用 MySQL 目录")
        return relation(request, graph, signals, deep, private)
    except (Ambiguous, ValidationError) as exc:
        detail = str(exc) if isinstance(exc, Ambiguous) else "请检查指标名称、日期、分组与筛选条件。"
        return dict(engine="local", fallback=False, result=None, clarification=detail)
