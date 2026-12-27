import os
from dataclasses import replace
from queue import LifoQueue
from unittest.mock import DEFAULT, Mock, patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from pymysql import OperationalError

from app.ask_data import data
from app.ask_data.agent import Query
from app.ask_data.analysis import read_total
from app.ask_data.data import DATASETS, active_sources
from app.ask_data.planner import Clarify, local_plan
from app.ask_data.query import Plan, measure
from app.ask_data.registry import Definition, MetricRule, FIELDS, inspect_table, store_definition
from app.main import app

client = TestClient(app)
URL = "/api/v1/ask"
AUTH = {"Authorization": "Bearer " + "a" * 40}


@pytest.fixture(autouse=True)
def isolated(monkeypatch):
    for name in list(os.environ):
        if name.startswith(("AGENT_", "ASK_", "MYSQL_")):
            monkeypatch.delenv(name)
    monkeypatch.setenv("ASK_TEST_FIXTURE", "1")


def source(**overrides):
    config = dict(dataset="sample", name="示例门店", description="门店经营", region="门店", category="产品",
                  sales="收入", units="销售量", unit="件", currency="yuan", mapping=dict(zip(FIELDS, FIELDS)),
                  table="bf_ask_public_sale")
    return Definition(**{**config, **overrides})


def test_registration_only_accepts_authorized_tables_and_distinct_columns():
    for changes in [{"table": "customer_secrets"}, {"table": "bf_ask_sources_v1"}, {"mapping": {}},
                    {"mapping": {**source().mapping, "region": "channel"}},
                    {"mapping": {**source().mapping, "region": "shop;drop"}},
                    {"aliases": {"sales": ["订单量"]}}, {"dataset": "outdoor"}]:
        with pytest.raises(ValidationError):
            source(**changes)
    cursor = Mock(rowcount=0)
    with pytest.raises(ValueError, match="版本"):
        store_definition(cursor, source(revision=3), {})
    assert cursor.execute.call_count == 1


def test_registry_auth_is_checked_before_discovery(monkeypatch):
    monkeypatch.delenv("ASK_TEST_FIXTURE")
    monkeypatch.setenv("ASK_REGISTRY", "1")
    with patch("app.ask_data.admin.connection") as connection:
        assert client.get(URL + "/admin").status_code == 403
        monkeypatch.setenv("ASK_ADMIN_TOKEN", "a" * 40)
        assert client.get(URL + "/admin").status_code == 401
        for operation in ("check", "save"):
            assert client.post(URL + "/admin/" + operation, json=source().model_dump()).status_code == 401
        connection.assert_not_called()
        with patch("app.ask_data.admin.inspect_table", return_value={"count": 9}):
            assert client.post(URL + "/admin/check", headers=AUTH, json=source().model_dump()).json() == {"count": 9}
        connection.return_value.__enter__.return_value.commit.assert_not_called()


def test_metric_aliases_are_used_in_planning_calculation_and_records():
    rule = MetricRule(key="per_item", name="件均价", unit="元", numerator="sales", denominator="units", aliases=["平均售价"])
    cost = MetricRule(key="cost_ratio", name="成本率", unit="%", numerator="cost", denominator="sales", aliases=["成本占比"])
    custom = replace(DATASETS["outdoor"], rules=(rule, cost), allow_model=False, aliases={"sales": ["实收额"]})
    token = active_sources.set({**DATASETS, "outdoor": custom})
    try:
        with patch("app.ask_data.agent.ask_config", side_effect=AssertionError):
            body = client.post(URL, json={"question": "今年各渠道平均售价同比如何"}).json()
        result = body["result"]
        total = result["total"]
        assert result["plan"]["metric"] == "per_item"
        assert total["per_item"] == round(total["sales"] / total["units"], 2)
        assert all(row["share"] is None for row in result["rows"])
        records = client.post(URL + "/records", json={"start": "2026-01-01", "end": "2026-12-31"}).json()
        assert records["total"] == total
        assert measure((0, 0, 0, 0))["per_item"] is None
        ratio = client.post(URL, json={"question": "今年成本占比同比"}).json()["result"]
        assert ratio["change"] == round(total["cost_ratio"] - ratio["previous"]["cost_ratio"], 2)
        with pytest.raises(ValidationError):
            Plan(**{**result["plan"], "dataset": "coffee"})
    finally:
        active_sources.reset(token)


def test_deep_analysis_adapts_to_data_and_reconciles_every_step():
    payload = {"question": "今年11月销售额环比为什么增长", "mode": "local"}
    response = client.post(URL + "/analyze", json=payload)
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    data = response.json()
    report = data["report"]
    assert report["checked"] and len(report["steps"]) == 7
    assert round(sum(item["value"] for item in report["factors"]), 2) == 5415109.42
    assert "天猫" in report["headline"] and "92.88%" in report["headline"]
    assert report["steps"][-1]["plan"]["filters"] == {"channel": ["天猫"]}
    assert any("COUNT(*)" in entry["sql"] for entry in data["result"]["trace"])
    assert len(data["result"]["trace"]) <= 18
    query = report["steps"][-1]["plan"]
    assert client.post(URL + "/explore", json=query).json()["result"]["total"]["sales"] == 11892404.47
    fixed = client.post(URL + "/analyze", json={"question": "去年华东天猫冲锋衣的毛利率同比"}).json()["report"]
    assert not fixed["factors"] and len(fixed["steps"]) == 2 and fixed["notes"]
    assert "贡献" not in fixed["headline"]


def test_deep_analysis_withholds_unverified_conclusions():
    with patch("app.ask_data.analysis.read_total", return_value=(1, {})):
        report = client.post(URL + "/analyze", json={"question": "今年销售额同比"}).json()["report"]
    assert not report["checked"] and not report["next"] and not report["steps"]


def test_analysis_question_accepts_model_priority_and_verifies_results():
    action = Query(tool="query", plan=local_plan("今年11月销售额环比", None), priority=["category", "region"])
    with patch("app.ask_data.agent.ask_config", return_value=Mock()), \
            patch("app.ask_data.agent.model_plan", return_value=action):
        body = client.post(URL, json={"question": "帮我做一份深度分析报告"}).json()
    assert body["engine"] == "model" and body["report"]["checked"]
    assert body["report"]["steps"][3]["title"] == "按品类分析"


def test_only_healthy_read_connections_are_reused(monkeypatch):
    monkeypatch.setenv("MYSQL_HOST", "mysql.test")
    monkeypatch.setattr(data, "_idle", LifoQueue(maxsize=6))
    with patch("app.ask_data.data.mysql_connection") as connect:
        db = connect.return_value
        for _ in range(2):
            with data.read_session() as (cur, engine):
                assert engine == "mysql"
                cur.execute.assert_called_with("START TRANSACTION READ ONLY")
        connect.assert_called_once()
        db.ping.assert_called_once_with(reconnect=False)
        assert db.rollback.call_count == 2
        with pytest.raises(RuntimeError), data.read_session():
            raise RuntimeError("查询失败")
        db.close.assert_called_once()
        assert data._idle.empty()


def test_network_retry_restarts_analysis_without_repeating_model_call():
    action = Query(tool="query", plan=local_plan("今年11月销售额环比", None))
    with patch("app.ask_data.agent.ask_config", return_value=Mock()), \
            patch("app.ask_data.agent.model_plan", return_value=action) as model, \
            patch("app.ask_data.analysis.read_total", wraps=read_total) as total:
        total.side_effect = [OperationalError(2013, "lost connection"), DEFAULT, DEFAULT]
        response = client.post(URL + "/analyze", json={"question": "今年11月销售额环比"})
    assert response.json()["report"]["checked"]
    assert total.call_count == 3
    model.assert_called_once()
    for code, attempts in [(1045, 1), (2003, 2)]:
        failed = Mock(side_effect=OperationalError(code, "database error"))
        with pytest.raises(OperationalError):
            data.retry_read(failed)
        assert failed.call_count == attempts


def test_custom_dictionary_handles_registered_values_without_static_channel_assumptions():
    custom = replace(DATASETS["outdoor"], name="示例门店", dimensions={
        "region": ["东北"], "channel": ["拼多多", "抖音"], "category": ["SKU甲"],
    })
    token = active_sources.set({**DATASETS, "sample": custom})
    try:
        plan = local_plan("东北拼多多的sku甲今年销售额", None, "sample")
        assert plan.filters == {"region": ["东北"], "channel": ["拼多多"], "category": ["SKU甲"]}
        with pytest.raises(Clarify):
            local_plan("线下销售额", None, "sample")
        reply = client.post(URL, json={"dataset": "outdoor", "question": "示例门店今年销售额"}).json()
        assert "切换" in reply["clarification"] and not reply["result"]
    finally:
        active_sources.reset(token)


def test_reject_duplicate_daily_dimension_combinations():
    cursor = Mock()
    cursor.fetchone.side_effect = [(2, "2025-01-01", "2025-01-01", 0), (1,)]
    types = ["date", "char", "char", "char", "int", "int", "decimal", "decimal"]
    columns = [{"name": key, "kind": kind} for key, kind in zip(FIELDS, types)]
    with patch("app.ask_data.registry.discover", return_value={source().table: columns}):
        with pytest.raises(ValueError, match="重复记录"):
            inspect_table(cursor, source())
