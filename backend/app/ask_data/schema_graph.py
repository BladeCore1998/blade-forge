"""只在当前库发现结构。所有 JOIN 的两端都来自本次只读事务的元数据。"""
from collections import defaultdict, deque
from dataclasses import dataclass, field
from os import getenv
import re

from .relations_demo import COLUMNS, PREFIX

DEMOS = {PREFIX + name for name in COLUMNS}
INTERNAL = {"bf_schema_migrations", "bf_ask_sources_v1", "bf_ask_metrics_v1"}
NAME = re.compile(r"[a-zA-Z_\u4e00-\u9fff][a-zA-Z0-9_\u4e00-\u9fff]{0,63}")
PRIVATE = re.compile(r"password|passwd|secret|token|api_?key|credential|private_key|身份证|密码|手机号|邮箱|phone|e_?mail|密钥", re.I)
NUMBERS = {"integer", "int", "decimal", "bigint", "tinyint", "smallint", "mediumint", "float", "double"}
DATES = {"date", "datetime", "timestamp"}
TEXT = {"char", "varchar", "enum", "text", "tinytext"}
HINT = "/*+ MAX_EXECUTION_TIME(3500) */"


class Ambiguous(ValueError):
    """需要用户澄清的业务问题。"""


def quote(name):
    if not NAME.fullmatch(name):
        raise Ambiguous("无效的库表标识符")
    return chr(96) + name + chr(96)


@dataclass
class Column:
    table: str
    name: str
    kind: str
    label: str
    aliases: list[str]
    unit: str
    role: str
    primary: bool = False
    values: list[str] = field(default_factory=list)

    @property
    def id(self):
        return self.table + "." + self.name

    def describe(self):
        return {"id": self.id, "label": self.label, "name": self.name, "kind": self.kind,
                "aliases": self.aliases, "unit": self.unit, "role": self.role, "primary": self.primary,
                "values": self.values}


@dataclass
class Table:
    name: str
    label: str
    columns: dict[str, Column] = field(default_factory=dict)
    unique: list[tuple] = field(default_factory=list)
    pk: tuple = ()


@dataclass(frozen=True)
class Edge:
    child: str
    parent: str
    pairs: tuple[tuple[str, str], ...]
    source: str
    matched: int | None = None

    def describe(self):
        return dict(child=self.child, parent=self.parent, pairs=self.pairs, source=self.source, matched=self.matched)


@dataclass
class Graph:
    tables: dict[str, Table]
    edges: list[Edge]
    warnings: list[str] = field(default_factory=list)

    def column(self, key):
        table, _, name = key.partition(".")
        if table not in self.tables or name not in self.tables[table].columns:
            raise Ambiguous("字段未获授权或表结构已变化，请重新识别")
        return self.tables[table].columns[name]

    def columns(self):
        return [col for table in self.tables.values() for col in table.columns.values()]

    def focus(self, name):
        if not name:
            return self
        if name not in self.tables:
            raise Ambiguous("所选表未开放或已不存在")
        names = {name}
        for _ in range(len(self.tables)):
            old = len(names)
            for edge in self.edges:
                if edge.child in names or edge.parent in names:
                    names.update((edge.child, edge.parent))
            if old == len(names):
                break
        return Graph({k: v for k, v in self.tables.items() if k in names},
                     [e for e in self.edges if e.child in names], self.warnings)

    def route(self, root, end, *, reverse=False):
        if root == end:
            return []
        queue = deque([(root, [], {root})])
        found = []
        visited = {root: 0}
        while queue:
            table, path, seen = queue.popleft()
            if len(path) >= 6 or (found and len(path) >= len(found[0])):
                continue
            for edge in self.edges:
                if table == edge.child:
                    target = edge.parent
                elif table == edge.parent and reverse:
                    target = edge.child
                else:
                    continue
                if target in seen:
                    continue
                step = path + [(table, target, edge)]
                if target == end:
                    found.append(step)
                    if len(found) > 1:
                        raise Ambiguous("存在多条同样短的关联路径。请缩小表范围或用视图标明关联角色。")
                elif visited.get(target, 7) >= len(step):
                    visited[target] = len(step)
                    queue.append((target, step, seen | {target}))
        if not found:
            raise Ambiguous("未找到可靠的多对一关联。整单金额按明细分组会重复计数，请改用明细金额、去重计数或调整数据范围。")
        return found[0]

    def describe(self):
        return {"tables": [{"name": t.name, "label": t.label, "columns": [c.describe() for c in t.columns.values()]}
                           for t in self.tables.values()], "edges": [e.describe() for e in self.edges],
                "warnings": self.warnings}


def column_info(table, name, kind, comment):
    parts = [s.strip()[:48] for s in (comment or name).split("|") if s.strip()]
    label, *aliases = parts or [name]
    unit = ""
    match = re.fullmatch(r"(.+?)[(（]([^()（）]{1,8})[)）]", label)
    if match:
        label, unit = match.groups()
    role = "date" if kind in DATES else "measure" if kind in NUMBERS else "dimension"
    if re.search(r"(^|_)(id|code|no)$|编号$|编码$", name, re.I) or re.search("编号$|编码$", label):
        role = "key"
    return Column(table, name, kind, label, aliases, unit, role)


def infer(cursor, graph):
    # 只尝试有明确命名依据的单列唯一键；同名 id、不同类型和多个候选均不猜测。
    candidates = defaultdict(list)
    for parent in graph.tables.values():
        for keys in set(parent.unique):
            if len(keys) != 1:
                continue
            key = keys[0]
            target = parent.columns[key]
            for col in graph.columns():
                if col.table == parent.name or col.kind != target.kind or col.role == "date":
                    continue
                if any(e.child == col.table and any(k == col.name for k, _ in e.pairs) for e in graph.edges):
                    continue
                field_name = col.name.lower()
                if field_name in ("id", "key", "code", "no") or not re.search(r"(_id|_code|编号|编码)$", field_name):
                    continue
                stem = re.sub(r"(_id|_code|编号|编码)$", "", field_name)
                if field_name == key.lower() or (key.lower() in ("id", "code") and
                        re.search(r"(^|_)" + re.escape(stem) + r"s?(_v\d+)?$", parent.name.lower())):
                    candidates[col.id].append(target)
    for idx, (name, targets) in enumerate(candidates.items()):
        if idx >= 16:
            graph.warnings.append("候选关联较多，仅校验前 16 项。可在数据库中补充外键。")
            break
        col = graph.column(name)
        if len(targets) != 1:
            graph.warnings.append(f"{col.id} 对应多个唯一键，已跳过")
            continue
        other = targets[0]
        child, parent = quote(col.table), quote(other.table)
        left, right = "a." + quote(col.name), "b." + quote(other.name)
        cursor.execute(f"SELECT {HINT} COUNT({left}), COUNT({right}) FROM {child} a LEFT JOIN {parent} b ON {left}={right}")
        count, matches = cursor.fetchone()
        if not count or count != matches:
            graph.warnings.append(f"{col.id} 与 {other.id} 匹配 {matches}/{count}，未启用")
            continue
        graph.edges.append(Edge(col.table, other.table, ((col.name, other.name),), "inferred", count))


def inspect(cursor, private=False, *, examples=False):
    allowed = DEMOS | {n.strip() for n in getenv("ASK_RELATION_TABLES", "").split(",")}
    cursor.execute("SELECT TABLE_NAME, TABLE_COMMENT FROM information_schema.tables "
                   "WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME")
    tables = {name: Table(name, (label or name)[:48]) for name, label in cursor.fetchall()
              if (private or name in allowed) and NAME.fullmatch(name) and not PRIVATE.search(name)
              and name.lower() not in INTERNAL}
    if not tables:
        raise Ambiguous("没有已开放的关联表，请检查数据库迁移或授权范围")
    if len(tables) > 100:
        raise Ambiguous("当前范围超过 100 张表，请用 ASK_RELATION_TABLES 指定需要公开分析的表")
    args = tuple(tables)
    marks = ",".join(["%s"] * len(args))
    scope = " WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (" + marks + ")"
    cursor.execute("SELECT TABLE_NAME,COLUMN_NAME,DATA_TYPE,COLUMN_COMMENT FROM information_schema.columns"
                   + scope + " ORDER BY TABLE_NAME,ORDINAL_POSITION", args)
    for table, name, kind, comment in cursor.fetchall():
        if (table in tables and NAME.fullmatch(name) and kind in NUMBERS | TEXT | DATES
                and not PRIVATE.search(name + " " + (comment or ""))):
            tables[table].columns[name] = column_info(table, name, kind, comment)
    tables = {k: t for k, t in tables.items() if t.columns}
    indexes = defaultdict(list)
    cursor.execute("SELECT TABLE_NAME,INDEX_NAME,COLUMN_NAME,SUB_PART FROM information_schema.statistics"
                   + scope + " AND NON_UNIQUE=0 ORDER BY SEQ_IN_INDEX", args)
    for table, key, col, prefix in cursor.fetchall():
        indexes[table, key].append(None if prefix else col)
    for (name, index), columns in indexes.items():
        if name not in tables or not all(k in tables[name].columns for k in columns):
            continue
        table = tables[name]
        table.unique.append(tuple(columns))
        if index == "PRIMARY":
            table.pk = tuple(columns)
            for key in columns:
                col = table.columns[key]
                col.primary = True
                if col.role == "measure" and not col.unit:
                    col.role = "key"
    edges = []
    graph = Graph(tables, edges)
    foreign = defaultdict(list)
    cursor.execute("SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME "
                   "FROM information_schema.key_column_usage" + scope +
                   " AND REFERENCED_TABLE_SCHEMA=DATABASE() ORDER BY ORDINAL_POSITION", args)
    for child, constraint, left, parent, right in cursor.fetchall():
        foreign[child, parent, constraint].append((left, right))
    for (child, parent, _), pairs in foreign.items():
        if child not in tables or parent not in tables or child == parent:
            continue
        if (all(k in tables[child].columns for k, _ in pairs) and
                tuple(k for _, k in pairs) in tables[parent].unique):
            edges.append(Edge(child, parent, tuple(pairs), "foreign"))
            for key, _ in pairs:
                tables[child].columns[key].role = "key"
    infer(cursor, graph)
    if examples:
        # 只为内置模拟库取少量可选筛选值。其他数据只读结构。
        dims = [c for c in graph.columns() if c.table in DEMOS and c.role == "dimension"]
        if dims:
            parts = [f"(SELECT DISTINCT {i}, {quote(c.name)} FROM {quote(c.table)} LIMIT 24)" for i, c in enumerate(dims)]
            cursor.execute(" UNION ALL ".join(parts))
            for i, value in cursor.fetchall():
                if value is not None:
                    dims[i].values.append(str(value))
    return graph
