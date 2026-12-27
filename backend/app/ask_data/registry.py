"""问数目录。注册时探测结构，读取时每个请求使用同一版数据字典。"""
import asyncio
import json
import re
from datetime import date
from os import getenv
from typing import Annotated, Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from pymysql import MySQLError

from ..check_services import InvalidSetting, mysql_connection, required
from .data import DATASETS, Dataset, DatasetId, active_sources, read_session, retry_read

SOURCES = "bf_ask_sources_v1"
METRICS_TABLE = "bf_ask_metrics_v1"
BAKERY = "bf_ask_bakery_demo_v1"
PUBLIC_PREFIX = "bf_ask_public_"
FIELDS = ("sold_on", "region", "channel", "category", "paid_orders", "units", "sales_cents", "cost_cents")
BASE = ("sales", "orders", "units", "profit", "margin", "average")
FACT_NAMES = {"sales": "实收金额", "orders": "订单量", "units": "售出数量", "profit": "毛利额", "cost": "成本"}
IDENT = r"^[A-Za-z_][A-Za-z_0-9]{0,63}$"
Word = Annotated[str, Field(pattern=r"^[\u4e00-\u9fffA-Za-z0-9_]{1,18}$")]
Fact = Literal["sales", "orders", "units", "profit", "cost"]


def allowed_tables():
    names = {s.table for s in DATASETS.values()} | {BAKERY}
    names.update(name.strip() for name in getenv("ASK_SOURCE_TABLES", "").split(","))
    return {s for s in names if re.fullmatch(IDENT, s) and s not in (SOURCES, METRICS_TABLE)}


def allowed(table):
    return bool(isinstance(table, str) and re.fullmatch(IDENT, table)
                and (table in allowed_tables() or table.startswith(PUBLIC_PREFIX)))


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class MetricRule(Schema):
    key: DatasetId
    name: Word
    numerator: Fact
    denominator: Fact | None = None
    unit: Annotated[str, Field(pattern=r"^[%\u4e00-\u9fff]{1,6}$")]
    aliases: list[Word] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def check(self):
        if self.key in (*BASE, "cost", "constructor", "prototype") or self.numerator == self.denominator:
            raise ValueError("指标代号冲突或分子与分母相同")
        if self.unit == "%" and not self.denominator:
            raise ValueError("百分比指标需要分母")
        return self

    def definition(self):
        formula = FACT_NAMES[self.numerator] + "合计"
        if self.denominator:
            formula += " ÷ " + FACT_NAMES[self.denominator] + "合计"
        return (self.name, self.unit, formula)

    def compute(self, facts):
        divisor = facts[self.denominator] if self.denominator else 1
        if not divisor:
            return None
        return round(facts[self.numerator] * (100 if self.unit == "%" else 1) / divisor, 2)


class Definition(Schema):
    dataset: DatasetId
    table: Annotated[str, Field(pattern=IDENT)]
    name: Word
    description: str = Field(min_length=1, max_length=45)
    region: Word
    category: Word
    sales: Word
    units: Word
    unit: Word
    currency: Literal["cent", "yuan"]
    mapping: dict[str, str]
    aliases: dict[str, list[Word]] = Field(default_factory=dict)
    rules: list[MetricRule] = Field(default_factory=list, max_length=12)
    revision: int = Field(default=0, ge=0)
    enabled: bool = True
    allowModel: bool = False
    simulated: bool = False

    @model_validator(mode="after")
    def validate_definition(self):
        if self.dataset in ("constructor", "prototype") or not allowed(self.table):
            raise ValueError("未授权的表或数据源代号")
        if set(self.mapping) != set(FIELDS) or len(set(self.mapping.values())) != len(FIELDS):
            raise ValueError("八个字段必须分别映射到不同的列")
        if not all(re.fullmatch(IDENT, s) for s in self.mapping.values()):
            raise ValueError("列名无效")
        if set(self.aliases) - set(BASE) or any(len(words) > 8 for words in self.aliases.values()):
            raise ValueError("基础指标或别名数量无效")
        if len({r.key for r in self.rules}) != len(self.rules):
            raise ValueError("指标代号不能重复")
        names = [self.sales, self.units, "订单量", "毛利额", "毛利率", "客单价"]
        names += [word for words in self.aliases.values() for word in words]
        for rule in self.rules:
            names += [rule.name, *rule.aliases]
        if len({n.lower() for n in names}) != len(names):
            raise ValueError("指标名和别名不能重复")
        if self.dataset in DATASETS:
            if self.table != DATASETS[self.dataset].table or self.mapping != dict(zip(FIELDS, FIELDS)) or self.currency != "cent" or not self.enabled:
                raise ValueError("内置数据源不可停用或改绑")
        return self

    def as_dataset(self, snapshot) -> Dataset:
        canonical = self.mapping == dict(zip(FIELDS, FIELDS)) and self.currency == "cent" and self.dataset in DATASETS
        return Dataset(
            self.name, self.description, self.table, snapshot["dimensions"], self.region, self.category,
            self.sales, self.units, self.unit, date.fromisoformat(snapshot["start"]), date.fromisoformat(snapshot["end"]),
            {} if canonical else self.mapping, self.currency, tuple(self.rules), self.aliases, self.revision,
            self.simulated or self.table in {s.table for s in DATASETS.values()} | {BAKERY}, self.allowModel,
        )


def connection():
    return mysql_connection(required("MYSQL_HOST"))


def discover(cur):
    names = sorted(allowed_tables())
    cur.execute("SELECT TABLE_NAME,COLUMN_NAME,DATA_TYPE,COLUMN_COMMENT FROM information_schema.columns "
                "WHERE TABLE_SCHEMA=DATABASE() AND (TABLE_NAME IN (" + ",".join(["%s"] * len(names)) + ") "
                "OR LEFT(TABLE_NAME,%s)=%s) ORDER BY TABLE_NAME,ORDINAL_POSITION", (*names, len(PUBLIC_PREFIX), PUBLIC_PREFIX))
    tables = {}
    for table, name, kind, comment in cur.fetchall():
        if allowed(table) and re.fullmatch(IDENT, name):
            tables.setdefault(table, []).append({"name": name, "kind": kind, "comment": comment[:64]})
    return tables


def inspect_table(cur, spec: Definition):
    types = {c["name"]: c["kind"] for c in discover(cur).get(spec.table, [])}
    integer = {"int", "bigint", "smallint", "tinyint", "mediumint"}
    for key, name in spec.mapping.items():
        if key == "sold_on":
            accepted = {"date", "char", "varchar"}
        elif key in FIELDS[1:4]:
            accepted = {"varchar", "char", "enum"}
        elif key in FIELDS[-2:] and spec.currency == "yuan":
            accepted = integer | {"decimal"}
        else:
            accepted = integer
        if types.get(name) not in accepted:
            raise ValueError(f"请检查 {key} 对应列的类型或表访问权限")
    day = "`" + spec.mapping["sold_on"] + "`"
    table = "`" + spec.table + "`"
    nulls = " OR ".join(f"`{name}` IS NULL" for name in spec.mapping.values())
    cur.execute(f"SELECT COUNT(*), MIN({day}), MAX({day}), SUM({nulls}) FROM {table}")
    count, start, end, invalid = cur.fetchone()
    if not count or invalid:
        raise ValueError("数据表为空或存在空字段")
    grain = ", ".join(f"`{spec.mapping[k]}`" for k in FIELDS[:4])
    cur.execute(f"SELECT 1 FROM {table} GROUP BY {grain} HAVING COUNT(*) > 1 LIMIT 1")
    if cur.fetchone():
        raise ValueError("同一日期和维度组合存在重复记录，请先用视图汇总")
    try:
        first, last = date.fromisoformat(str(start)), date.fromisoformat(str(end))
    except ValueError:
        raise ValueError("日期列应使用 DATE 或 YYYY-MM-DD") from None
    if first.year < 2000 or last.year > 2099 or (last.year - first.year) * 12 + last.month - first.month >= 92:
        raise ValueError("请用视图限制在 2000 至 2099 年内且最多 92 个月")
    if types[spec.mapping["sold_on"]] != "date":
        cur.execute(f"SELECT DISTINCT {day} FROM {table} LIMIT 3001")
        days = cur.fetchall()
        if len(days) > 3000 or any(date.fromisoformat(str(v)).isoformat() != v for v, in days):
            raise ValueError("日期值必须统一为 YYYY-MM-DD")
    dims = {}
    for key in FIELDS[1:4]:
        col = spec.mapping[key]
        cur.execute(f"SELECT DISTINCT `{col}` FROM {table} ORDER BY 1 LIMIT 61")
        values = [value for value, in cur.fetchall()]
        if len(values) > 60 or any(not v.strip() or v.strip() != v or len(v) > 40 for v in values):
            raise ValueError("每个维度限 60 个非空值，每项最多 40 字且首尾无空格")
        if spec.dataset in DATASETS:
            expected = DATASETS[spec.dataset].dimensions[key]
            if set(values) != set(expected):
                raise ValueError("内置数据源维度与字典不一致")
            values = expected
        dims[key] = values
    return {"count": count, "start": first.isoformat(), "end": last.isoformat(), "dimensions": dims}


def store_definition(cur, spec, snapshot):
    content = spec.model_dump_json(exclude={"rules", "revision"})
    values = (content, json.dumps(snapshot, ensure_ascii=False), spec.dataset)
    if spec.revision:
        cur.execute(f"UPDATE {SOURCES} SET config=%s,snapshot=%s,revision=revision+1 WHERE code=%s AND revision=%s",
                    (*values, spec.revision))
        if cur.rowcount != 1:
            raise ValueError("配置版本已更新，请重新加载后再保存")
        cur.execute(f"DELETE FROM {METRICS_TABLE} WHERE source_code=%s", (spec.dataset,))
    else:
        cur.execute(f"INSERT INTO {SOURCES} (config,snapshot,code) VALUES (%s,%s,%s)", values)
    for position, rule in enumerate(spec.rules):
        cur.execute(f"INSERT INTO {METRICS_TABLE} (source_code,metric_code,position_no,config) VALUES (%s,%s,%s,%s)",
                    (spec.dataset, rule.key, position, rule.model_dump_json()))


def definitions(cur):
    cur.execute(f"SELECT s.code,s.config,s.snapshot,s.revision,m.config FROM {SOURCES} s "
                f"LEFT JOIN {METRICS_TABLE} m ON s.code=m.source_code ORDER BY s.id,m.position_no")
    records = {}
    for code, config, snapshot, revision, metric in cur.fetchall():
        if code not in records:
            current = json.loads(config)
            if not allowed(current.get("table")):
                continue
            records[code] = ({**current, "dataset": code, "revision": revision, "rules": []}, json.loads(snapshot))
        if metric:
            records[code][0]["rules"].append(json.loads(metric))
    return [(Definition.model_validate(item), snap) for item, snap in records.values()]


def load_sources():
    with read_session() as (cur, _):
        return {spec.dataset: spec.as_dataset(snapshot) for spec, snapshot in definitions(cur) if spec.enabled}


async def bind_registry():
    if getenv("ASK_REGISTRY") != "1" or getenv("ASK_TEST_FIXTURE") == "1":
        yield
        return
    try:
        sources = await asyncio.to_thread(retry_read, load_sources)
        if "outdoor" not in sources:
            raise ValueError()
    except (InvalidSetting, MySQLError, OSError, ValueError, KeyError) as error:
        raise HTTPException(503, "无法加载问数目录，请核对 MySQL 和元数据表") from error
    token = active_sources.set(sources)
    try:
        yield
    finally:
        active_sources.reset(token)
