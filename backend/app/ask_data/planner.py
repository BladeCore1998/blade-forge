"""无模型时将常见中文零售问题解析成与模型工具相同的 Plan。"""

import re
from datetime import date, timedelta

from pydantic import ValidationError

from .data import DATASETS, DatasetId, source_for
from .query import Plan, catalog_for, shift_month

METRIC_WORDS = {
    "margin": r"毛利率|利润率",
    "average": r"客单价|平均每单|单均|每单平均",
    "profit": r"毛利(?!率)|利润(?!率)",
    "orders": r"订单|单量|多少单|几单|笔数|成交单",
    "units": r"销量|销售量|件数|卖了多少件|卖出多少|售出",
    "sales": r"销售|收入|营收|流水|成交额|业绩|gmv|卖了多少钱|生意",
}
GROUP_WORDS = {
    "region": r"区域|地区|大区|分区|哪个区|各地|哪里",
    "channel": r"渠道|平台|网店",
    "category": r"品类|类别|分类|类目|商品|产品|哪款|哪种|单品",
    "day": r"按天|逐日|分日|每天|每日|日趋势|哪天|哪一天|按日|各天",
    "month": r"按月|逐月|分月|每月|月度|各月|哪个月|哪月|每个月|各个月",
    "total": r"合计|汇总|一共|总共|总体|整体",
}
NUMBERS = {"一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5,
           "六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "十一": 11, "十二": 12}


class Clarify(ValueError):
    pass


def number(text):
    return NUMBERS[text] if text in NUMBERS else int(text)


def months(year, start, length=1):
    first = date(year, start, 1)
    return first, shift_month(first, length) - timedelta(days=1)


def explicit_month(question):
    """完整单月的对比期由执行器计算，不能并入本期。多段日期保留给范围解析器。"""
    q = re.sub(r"\s+", "", question).replace("去年同期", "")
    match = re.search(r"(?:20\d\d年|今年|去年)(?:\d{1,2}|[一二三四五六七八九十]+)月|20\d\d[-/]\d{1,2}(?!\d)", q)
    if not match:
        return None
    rest = q[:match.start()] + q[match.end():]
    if re.search(r"年|月|周|季度|[日号]|上旬|中旬|下旬|[-~至到]\d|前\d+天|最近|过去", rest):
        return None
    return match[0]


def explicit_comparison(question, default):
    if "同比" in question and "环比" not in question:
        return "yoy"
    if "环比" in question and "同比" not in question:
        return "previous"
    return default


def relative_comparison(q: str, last: Plan | None) -> str:
    """先识别比较对象，防止把「本月比上月」的上月当作本期。"""
    for target, comparison, default in (
        (r"去年(?:同期)?", "同比", "今年"),
        (r"上个?季度", "环比", "本季度"),
        (r"上个?月", "环比", "本月"),
        (r"昨天|昨日", "环比", "今天"),
    ):
        pattern = rf"(?:相比|对比|较|(?<![环同占])比)(?:{target})|[和与跟](?:{target})(?:相比|对比|比)"
        normalized, count = re.subn(pattern, comparison, q)
        if count:
            # 追问继承选中的时间和过滤条件。独立提问没有本期时按比较粒度补齐。
            if not last and not re.search(r"年|20\d\d|q[1-4]|[本上下这]个?[月季周]|[今昨][日天]|[0-9一二两三四五六七八九十]个?[月季周日天]", normalized):
                normalized = default + normalized
            return normalized
    return q


def dates(q: str, last: Plan | None, first: date, anchor: date):
    year_match = re.search(r"(20\d{2})年?", q)
    year = int(year_match[1]) if year_match else anchor.year - int("去年" in q)
    if not year_match and last and "今年" not in q and "去年" not in q:
        year = last.end.year
    full = re.findall(r"(20\d\d)[./年-](\d{1,2})[./月-](\d{1,2})", q)
    if full:
        days = [date(*map(int, d)) for d in full]
        return days[0], days[-1]
    if m := re.search(r"(?:近|过去|最近)(\d{1,3}|[一二两三四五六七八九十]+)个?(天|日|月|季度|周|年)", q):
        n = number(m[1])
        if m[2] in ("天", "日", "周"):
            return anchor - timedelta(days=n * (7 if m[2] == "周" else 1) - 1), anchor
        return shift_month(anchor, 1 - n * {"月": 1, "季度": 3, "年": 12}[m[2]]), anchor
    if m := re.search(r"前(\d{1,2}|[一二两三四五六七八九十]+)个月", q):
        return months(year, 1, number(m[1]))
    if re.search(r"本周|这周|上周", q):
        monday = anchor - timedelta(days=anchor.weekday())
        return (monday - timedelta(days=7), monday - timedelta(days=1)) if "上周" in q else (monday, anchor)
    if "昨天" in q or "昨日" in q:
        day = anchor - timedelta(days=1)
        return day, day
    if "今天" in q or "今日" in q:
        return anchor, anchor
    if "上个月" in q or "上月" in q:
        return months(shift_month(anchor, -1).year, shift_month(anchor, -1).month)
    if re.search(r"本月|这个月|当月", q):
        return months(anchor.year, anchor.month)
    if re.search(r"上季度|上个季度|本季度|这季度", q):
        quarter = shift_month(anchor, -((anchor.month - 1) % 3) - (3 if "上" in q else 0))
        return months(quarter.year, quarter.month, 3)
    if m := re.search(r"(?:第?([1-4一二三四])季度?|q([1-4]))", q):
        return months(year, 3 * number(m[1] or m[2]) - 2, 3)
    if m := re.search(r"([上下])半年", q):
        return months(year, 1 if m[1] == "上" else 7, 6)
    if m := re.search(r"(\d{1,2})月?[-~至到](\d{1,2})月", q):
        return months(year, int(m[1]), int(m[2]) - int(m[1]) + 1)
    if m := re.search(r"(\d{1,2}|[一二三四五六七八九十]+)月(?:(\d{1,2})[日号])?", q):
        if m[2]:
            day = date(year, number(m[1]), int(m[2]))
            return day, day
        return months(year, number(m[1]))
    if m := re.search(r"20\d{2}[-/](\d{1,2})", q):
        return months(year, int(m[1]))
    if "双十一" in q:
        return date(year, 11, 11), date(year, 11, 11)
    if "全部时间" in q or "两年" in q or "所有年份" in q:
        return first, anchor
    if year_match or re.search(r"今年|去年|全年|本年", q):
        return months(year, 1, 12)
    if last:
        return last.start, last.end
    return months(year, 1, 12)


def local_plan(question: str, last: Plan | None, dataset: DatasetId = "outdoor") -> Plan:
    q = re.sub(r"\s+", "", question.lower())
    spec = source_for(dataset)
    q = q.replace(spec.name.lower(), "")
    first, anchor = spec.first, spec.last
    catalog = catalog_for(dataset)
    words = [(word.lower(), key) for key, info in catalog["metrics"].items()
             for word in [info[0], *catalog["aliases"].get(key, [])]]
    named = next(((word, key) for word, key in sorted(words, key=lambda w: -len(w[0])) if word in q), None)
    # 在判断不支持的业务词之前，先识别当前字典已登记的名称和取值。
    remaining = q.replace(named[0], "") if named else q
    for label in (spec.region, spec.category, *(v for values in spec.dimensions.values() for v in values)):
        remaining = remaining.replace(label.lower(), "")
    if (re.search(r"退款|退货|净利|客户数|复购|转化|会员|库存|访问|流量|用户|预测|明年|天气|删除|修改|sql|drop|select|密码|工资|下周|下月|省份|华中|东北|西北|东南|淘宝|拼多多|抖音|排除|不含|除了|城市|成本", remaining)
            or (dataset not in DATASETS and re.search("线上|线下", remaining))):
        scope = f"当前库只包含{spec.name}的已付订单" if dataset in DATASETS else f"当前数据源是{spec.name}"
        raise Clarify(f"{scope}。请按数据字典里的指标和维度提问。")
    if re.search(r"重新|换个问题|忽略上|取消筛选|清除筛选|不限", q):
        last = None
    q = relative_comparison(q, last)
    metrics = dict(METRIC_WORDS)
    groups = dict(GROUP_WORDS)
    groups["region"] += "|" + re.escape(spec.region.lower())
    groups["category"] += "|" + re.escape(spec.category.lower())
    if dataset == "coffee":
        metrics["units"] += "|杯数|多少杯|几杯"
        metrics["sales"] += "|营业额"
        groups["category"] += "|饮料|口味"
        groups["region"] += "|分店|店铺|哪家店"
    if dataset == "cinema":
        metrics["units"] += "|售票量|票数|多少张|观影人次"
        metrics["sales"] += "|票房"
        groups["category"] += "|片种|影片类别|电影类型|类型"
    if dataset == "books":
        metrics["units"] += "|册数|多少册|多少本"
        groups["category"] += "|书类|书籍分类"
    metric = named[1] if named else next((key for key, words in metrics.items() if re.search(words, q)), None)
    grouping = q.replace(named[0], "") if named else q
    for key, values in spec.dimensions.items():
        suffix = {"region": f"(?:{spec.region}|地区|区域|大区)?", "channel": "(?:渠道|平台)?", "category": ""}[key]
        grouping = re.sub("(?:" + "|".join(map(re.escape, values)) + ")" + suffix, "", grouping, flags=re.I)
    group = next((key for key, words in groups.items() if re.search(words, grouping)), None)
    filters = dict(last.filters) if last else {}
    mentioned = False
    for key, available in spec.dimensions.items():
        chosen = [value for value in available if value.lower() in q]
        if dataset in DATASETS and key == "channel" and "线上" in q:
            chosen = available[:2]
        if dataset in DATASETS and key == "channel" and "线下" in q:
            chosen = available[2:]
        if chosen:
            mentioned = True
            filters[key] = chosen
            if len(chosen) > 1 and group is None and "线上" not in q:
                group = key
        elif group == key or (key == "region" and re.search(r"全国|所有区域", q)):
            filters.pop(key, None)

    explain = bool(re.search(r"原因|为什么|归因|贡献|驱动|为何|分析一下变化", q))
    trend = bool(re.search(r"趋势|走势|变化曲线|波动|怎么变", q))
    rank = re.search(r"(?:前|top|倒数|最[高低多少好差]的?)(\d{1,2}|[一二两三四五六七八九十])(?!\d|天|个月|年)", q)
    single = re.search(r"最高|最低|最多|最少|最好|最差|第一(?!季)|最大|最小|最快", q)
    compare = ("yoy" if "同比" in q or "去年同期" in q else
               "previous" if re.search(r"环比|上期|上一期|上个月比|上月比|增长|增速|下降|涨幅|增幅|对比上", q)
               else "none" if "不对比" in q else None)
    if not (metric or group or mentioned or trend or compare or rank or single or explain
            or (last and re.search(r"年|月|天|季度|上期|汇总|改成|占比", q))):
        names = "、".join(metric[0] for metric in catalog_for(dataset)["metrics"].values())
        raise Clarify(f"想看哪项数据？可以问{names}。")
    try:
        start, end = dates(q.replace("去年同期", ""), last, first, anchor)
    except (ValueError, OverflowError):
        raise Clarify("日期无效，请指定有效的年月或起止日期。") from None
    if not re.search(r"20\d\d|去年|近|过去|昨天|上月|上个|上季度|上周", q) and end >= first and start <= anchor:
        start, end = max(first, start), min(anchor, end)
    if not first <= start <= end <= anchor:
        raise Clarify(f"数据仅覆盖 {first} 至 {anchor}，请调整时间范围。")
    if not group and trend:
        group = "day" if (end - start).days < 32 else "month"
    if not group and (rank or single or "占比" in grouping) and (not last or last.group == "total"):
        raise Clarify(f"要按{spec.category}、渠道还是{spec.region}比较？请在问题里指定一个维度。")
    group = group or (last.group if last else "total")
    if group == "day" and (end - start).days >= 92:
        raise Clarify("按天分析最多覆盖 92 天，请缩短时间范围或改为按月查看。")
    if group == "month" and start == end:
        group = "day"
    compare = compare or (last.compare if last else "none")
    if explain and compare == "none":
        compare = "previous"
    sort = ("growth" if re.search(r"增速|增长最快|涨幅|增幅", q)
            else "asc" if re.search(r"最低|最少|最差|最小|倒数|升序|从低到高", q)
            else "desc" if rank or single or re.search(r"降序|排名|排行", q) else "default")
    try:
        return Plan(dataset=dataset, metric=metric or (last.metric if last else "sales"), group=group, start=start,
                    end=end, filters=filters, compare=compare, sort=sort, explain=explain,
                    limit=number(rank[1]) if rank else (1 if single else None))
    except ValidationError:
        raise Clarify("请检查排名数量、日期或对比条件。") from None
