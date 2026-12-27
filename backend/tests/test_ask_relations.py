"""完全离线验证多表选路、SQL 聚合与权限。测试库故意使用不同于零售演示的字段。"""
import sqlite3
from contextlib import closing
from datetime import date
from unittest.mock import Mock, patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.ask_data.multi import relation_metrics
from app.ask_data.relational_agent import Decision, RelRequest, analyze, decide
from app.ask_data.unified import combine, matches, relation_words
from app.ask_data.relational_query import RelPlan, Run, compile_query, validate
from app.ask_data.schema_graph import Ambiguous, Edge, Graph, Table, column_info, infer, inspect
from app.main import app


def table(name, pk, *cols):
    t = Table(name, name, pk=pk, unique=[pk])
    for key, kind, label in cols:
        c = column_info(name, key, kind, label)
        c.primary = key in pk
        t.columns[key] = c
    return t


@pytest.fixture
def graph():
    labs = table("labs", ("id",), ("id", "int", "实验室编号"), ("campus", "varchar", "校区"))
    runs = table("runs", ("id",), ("id", "int", "批次编号|批次数"), ("lab_id", "int", "实验室编号"),
                 ("fee", "decimal", "检测费(元)|费用"))
    items = table("items", ("run_id", "seq"), ("run_id", "int", "批次编号"), ("seq", "int", "序号"),
                  ("minutes", "int", "耗时(分钟)"), ("item", "varchar", "项目"))
    return Graph({t.name: t for t in (labs, runs, items)}, [
        Edge("items", "runs", (("run_id", "id"),), "foreign"),
        Edge("runs", "labs", (("lab_id", "id"),), "inferred", 3),
    ])


@pytest.fixture
def cursor():
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript("""
        CREATE TABLE labs (id INT PRIMARY KEY, campus TEXT);
        CREATE TABLE runs (id INT PRIMARY KEY, lab_id INT, fee INT);
        CREATE TABLE items (run_id INT, seq INT, minutes INT, item TEXT, PRIMARY KEY (run_id,seq));
        INSERT INTO labs VALUES (1,'东区'),(2,'西区');
        INSERT INTO runs VALUES (10,1,30),(11,1,30),(12,2,90);
        INSERT INTO items VALUES (10,1,3,'材料'),(10,2,4,'材料'),(11,1,7,'材料'),(12,1,16,'仪器');
        PRAGMA query_only=ON;
        """)
        cur = db.cursor()
        adapter = Mock()
        adapter.execute.side_effect = lambda sql, args=(): cur.execute(sql.replace("%s", "?"), args)
        adapter.fetchall.side_effect = cur.fetchall
        adapter.fetchone.side_effect = cur.fetchone
        yield adapter


def test_independent_groups_and_followup_on_arbitrary_schema(graph, cursor):
    action, engine, _ = decide(graph, RelRequest(question="各校区的耗时"), False)
    result = analyze(graph, cursor, action, True)
    assert engine == "local" and result["total"] == 30 and result["unit"] == "分钟"
    assert len(result["links"]) == 2 and result["checks"] >= 3
    assert result["rows"][0]["labels"] == ("西区",)
    assert result["steps"][-1]["plan"].filters == {"labs.campus": "西区"}
    next_action, _, _ = decide(graph, RelRequest(question="校区=东区，按项目", context=action.plan), False)
    assert analyze(graph, cursor, next_action, False)["total"] == 14


def test_child_filter_does_not_multiply_fee_or_merge_equal_amounts(graph, cursor):
    plan = RelPlan(measure="runs.fee", filters={"items.item": "材料"}, groups=["labs.campus"])
    result = analyze(graph, cursor, Decision(plan=plan), False)
    assert result["total"] == 60 and result["count"] == 2
    assert result["rows"][0]["value"] == 60
    assert " IN (SELECT " in result["trace"][0]["sql"]
    with pytest.raises(Ambiguous, match="重复"):
        validate(graph, RelPlan(measure="runs.fee", groups=["items.item"]))
    unique = RelPlan(measure="runs.id", aggregation="distinct", groups=["items.item"])
    result = analyze(graph, cursor, Decision(plan=unique), False)
    assert result["total"] == 3 and result["rows"][0]["value"] == 2


def test_multiple_measures_on_arbitrary_schema_keep_their_own_grain(graph, cursor):
    keys, _ = matches("各校区耗时、批次数、费用和平均耗时", relation_words(graph))
    assert keys == ["sum@items.minutes", "distinct@runs.id", "sum@runs.fee", "avg@items.minutes"]
    decision = Decision(plan=RelPlan(measure="items.minutes", groups=["labs.campus"]))
    result, matrix = relation_metrics(graph, cursor, decision, keys, True)
    assert len(result["links"]) == 2
    assert [m["value"] for m in matrix["metrics"]] == [30, 3, 150, 7.5]
    rows = {r["label"]: [v["value"] for v in r["cells"]] for r in matrix["rows"]}
    assert rows["西区"] == [16, 1, 90, 16]
    assert rows["东区"][:3] == [14, 2, 60]
    assert matrix["insights"]


def test_invalid_extra_measure_stops_all_business_queries(graph, cursor):
    decision = Decision(plan=RelPlan(measure="items.minutes", groups=["items.item"]))
    with pytest.raises(Ambiguous, match="重复"):
        relation_metrics(graph, cursor, decision, ["sum@items.minutes", "sum@runs.fee"], False)
    with pytest.raises(Ambiguous):
        relation_metrics(graph, cursor, decision, ["sum@items.minutes", "avg@hidden.price"], False)
    graph.tables["other"] = table("other", ("id",), ("price", "decimal", "价格"))
    with pytest.raises(Ambiguous, match="关联"):
        relation_metrics(graph, cursor, Decision(plan=RelPlan(measure="items.minutes")),
                         ["sum@items.minutes", "sum@other.price"], False)
    cursor.execute.assert_not_called()
    assert combine(["f", "g"], ["a", "b", "c", "d", "e", "f"], "再加上") == list("abcdefg")


def test_monthly_points_compare_with_last_month_at_same_location(graph, cursor):
    graph.tables["runs"].columns["day"] = column_info("runs", "day", "date", "日期")
    plan = RelPlan(measure="runs.fee", groups=["runs.day", "labs.campus"], dateField="runs.day", compare="previous")
    run = Run(graph, cursor)
    run.grouped = Mock(side_effect=[
        {("2026-01", "东区"): 10, ("2026-02", "东区"): 15, ("2026-02", "西区"): 99},
        {("2025-11", "东区"): 2, ("2025-12", "东区"): 5},
    ])
    rows = run.breakdown(plan, "趋势", plan.groups, (date(2026, 1, 1), date(2026, 2, 28)),
                         (date(2025, 11, 1), date(2025, 12, 31)), (124, 3), (7, 2))
    assert [r["before"] for r in rows] == [5, 10, None]
    assert [r["change"] for r in rows] == [100, 50, None]


def test_many_metrics_batched_by_root_and_grain_in_original_order(graph, cursor):
    keys = ["sum@items.minutes", "sum@runs.fee", "avg@items.minutes", "max@runs.fee",
            "min@items.minutes", "avg@runs.fee", "max@items.minutes", "distinct@runs.id"]
    decision = Decision(plan=RelPlan(measure="items.minutes", groups=["labs.campus"]))
    result, matrix = relation_metrics(graph, cursor, decision, keys, False)
    assert [m["key"] for m in matrix["metrics"]] == keys
    assert [m["value"] for m in matrix["metrics"]] == [30, 150, 7.5, 90, 3, 50, 16, 3]
    assert matrix["rows"][0]["label"] == "西区"
    assert [c["value"] for c in matrix["rows"][0]["cells"]] == [16, 90, 16, 90, 16, 90, 16, 1]
    assert len(result["trace"]) == 8
    assert any("AVG(" in entry["sql"] and "MAX(" in entry["sql"] for entry in result["trace"])


def test_single_month_model_plan_keeps_baseline_separate(graph, monkeypatch):
    graph.tables["runs"].columns["day"] = column_info("runs", "day", "date", "日期")
    monkeypatch.setenv("ASK_RELATION_MODEL_TABLES", "labs,runs,items")
    wrong = Decision(plan=RelPlan(measure="runs.fee", dateField="runs.day",
                                  period="2026-10-01至2026-11-30", compare="yoy"))
    with patch("app.ask_data.relational_agent.ask_config", return_value=Mock()), \
            patch("app.ask_data.relational_agent.model_decision", return_value=wrong):
        decision, engine, _ = decide(graph, RelRequest(question="2026年11月检测费环比", mode="auto"), True)
    assert engine == "model" and decision.plan.period == "2026年11月"
    assert decision.plan.compare == "previous"


def test_inference_only_uses_unique_compatible_keys_with_complete_matches(graph, cursor):
    graph.edges.pop()
    infer(cursor, graph)
    assert graph.edges[-1].source == "inferred" and graph.edges[-1].matched == 3
    graph.edges.pop()
    check = Mock()
    check.fetchone.return_value = (3, 2)
    infer(check, graph)
    assert graph.warnings and len(graph.edges) == 1
    graph.tables["labs"].unique = []
    infer(cursor, graph)
    assert len(graph.edges) == 1


def test_inspect_handles_composite_keys_and_private_columns(monkeypatch):
    monkeypatch.setenv("ASK_RELATION_TABLES", "tracking,sites")
    cur = Mock()
    cur.fetchall.side_effect = [
        [("tracking", "追踪"), ("sites", "站点"), ("bf_ask_sources_v1", ""), ("hidden", "")],
        [("tracking", "x", "int", ""), ("tracking", "y", "int", ""), ("tracking", "duration", "int", "时长"),
         ("sites", "a", "int", ""), ("sites", "b", "int", ""), ("sites", "city", "varchar", "城市"),
         ("sites", "api_key", "varchar", ""), ("hidden", "value", "int", "")],
        [("sites", "PRIMARY", "a", None), ("sites", "PRIMARY", "b", None)],
        [("tracking", "fk", "x", "sites", "a"), ("tracking", "fk", "y", "sites", "b")],
    ]
    model = inspect(cur)
    assert set(model.tables) == {"tracking", "sites"} and "api_key" not in model.tables["sites"].columns
    plan = RelPlan(measure="tracking.duration", groups=["sites.city"])
    sql, _, links = compile_query(model, plan, None, plan.groups)
    assert len(links) == 1 and len(links[0].pairs) == 2 and " AND " in sql


def test_untrusted_fields_ambiguous_paths_and_values(graph):
    plan = RelPlan(measure="runs.fee", filters={"labs.campus": "甲' OR 1=1 --"})
    sql, args, _ = compile_query(graph, plan, None, [])
    assert args[0] not in sql and "%s" in sql
    with pytest.raises(Ambiguous):
        validate(graph, RelPlan(measure="runs.fee;DELETE"))
    with pytest.raises(ValidationError):
        RelPlan(measure="runs.fee", sql="DELETE")
    graph.edges.append(Edge("runs", "labs", (("id", "id"),), "foreign"))
    with pytest.raises(Ambiguous, match="多条"):
        graph.route("runs", "labs")
    with pytest.raises(Ambiguous):
        graph.focus("other")


def test_model_cannot_change_scope_or_emit_sql(graph, monkeypatch):
    monkeypatch.delenv("ASK_RELATION_MODEL_TABLES", raising=False)
    request = RelRequest(question="各校区检测费", mode="auto")
    with patch("app.ask_data.relational_agent.ask_config", side_effect=AssertionError):
        assert decide(graph, request, True)[1] == "local"
    monkeypatch.setenv("ASK_RELATION_MODEL_TABLES", "labs,runs,items")
    with patch("app.ask_data.relational_agent.ask_config", return_value=Mock()), \
            patch("app.ask_data.relational_agent.model_decision", return_value=Decision(plan=RelPlan(measure="private.id"))):
        assert decide(graph, request, True)[1:] == ("local", True)
    with patch("app.ask_data.relational_agent.ask_config", return_value=Mock()), \
            patch("app.ask_data.relational_agent.model_decision", return_value=Decision(
                  plan=RelPlan(measure="runs.fee"), measures=["sum@private.amount"])):
        assert decide(graph, request, True)[1:] == ("local", True)
    nested = Decision.model_validate({"plan": {"measure": "runs.fee", "priority": ["labs.campus"],
                                             "grain": None, "limit": None}})
    assert nested.priority == ["labs.campus"] and nested.plan.limit == 12
    with pytest.raises(ValidationError):
        Decision.model_validate({"plan": {"measure": "runs.fee", "sql": "SELECT 1"}})


def test_private_access_checked_before_database(monkeypatch):
    monkeypatch.setenv("ASK_REGISTRY", "1")
    monkeypatch.delenv("ASK_TEST_FIXTURE", raising=False)
    monkeypatch.setenv("ASK_ADMIN_TOKEN", "s" * 40)
    url = "/api/v1/ask/relations"
    client = TestClient(app)
    with patch("app.ask_data.relations.read_session") as read:
        auth = {"Authorization": "Bearer invalid"}
        assert client.get(url + "/schema", headers=auth).status_code == 401
        assert client.post(url + "/query", json={"question": "金额"}, headers=auth).status_code == 401
        monkeypatch.setenv("ASK_REGISTRY", "0")
        assert client.get(url + "/schema").status_code == 403
        read.assert_not_called()
