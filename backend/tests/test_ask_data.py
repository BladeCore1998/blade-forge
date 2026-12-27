import json
import os
import sqlite3
from datetime import date
from unittest.mock import patch

import httpx
import pymysql
import pytest
from fastapi.testclient import TestClient

from app.ask_data import data, seed
from app.ask_data.planner import local_plan
from app.ask_data.query import change, measure
from app.main import app

client = TestClient(app)
URL = "/api/v1/ask"


@pytest.fixture(autouse=True)
def isolated(monkeypatch):
    for key in list(os.environ):
        if key.startswith(("AGENT_", "MYSQL_")):
            monkeypatch.delenv(key)
    monkeypatch.setenv("ASK_TEST_FIXTURE", "1")


def ask(q, **options):
    result = client.post(URL, json={"question": q, **options})
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    return result.json()


def test_explore_overview_and_drilldown_reconcile_without_model():
    chart = {"dataset": "outdoor", "start": "2026-01-01", "end": "2026-12-31",
             "group": "month", "metric": "sales", "compare": "yoy"}
    with patch("app.ask_data.agent.ask_config", side_effect=AssertionError):
        overview = client.post(URL + "/explore", json=chart)
        assert overview.headers["cache-control"] == "no-store"
        assert overview.json()["engine"] == "direct"
        result = overview.json()["result"]
        assert len(result["rows"]) == 12 and result["changes"]["sales"] == 14.6
        assert result["changes"]["margin"] == round(37.85 - result["previous"]["margin"], 2)
        month = result["rows"][10]
        request = {**chart, "start": month["dates"][0], "end": month["dates"][1], "group": "channel"}
        channels = client.post(URL + "/explore", json=request).json()["result"]
        assert channels["total"] == month["stats"] and channels["previous"]["sales"] == month["before"]
        channel = channels["rows"][0]
        detail = client.post(URL + "/explore", json={
            **request, "filters": {"channel": [channel["label"]]}, "group": "day",
        }).json()["result"]
        assert len(detail["rows"]) == 30 and detail["total"] == channel["stats"]
        assert detail["plan"]["compare"] == "yoy"


def test_explore_requires_scoped_read_only_query():
    chart = {"start": "2026-01-01", "end": "2026-12-31", "metric": "units", "group": "month"}
    with patch("app.ask_data.query.reader") as read:
        assert client.post(URL + "/explore", json=chart).status_code == 422
        for bad in ({"dataset": "unknown"}, {"sql": "SELECT 1"}, {"limit": 1}, {"explain": True},
                    {"filters": {"region": ["北京"]}}, {"group": "day"}, {"metric": "not_registered"}):
            assert client.post(URL + "/explore", json={**chart, "dataset": "books", **bad}).status_code == 422
        read.assert_not_called()
    with patch("app.ask_data.query.reader", side_effect=pymysql.OperationalError("private")):
        failed = client.post(URL + "/explore", json={**chart, "dataset": "books"})
    assert failed.status_code == 503 and "private" not in failed.text


def test_records_preview_paginates_fixed_table_and_recomputes_totals():
    scope = {"start": "2025-01-01", "end": "2026-12-31"}
    with patch("app.ask_data.agent.model_plan") as model:
        response = client.post(URL + "/records", json=scope)
        model.assert_not_called()
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    first = response.json()
    assert first["source"] == "sqlite" and first["table"] == data.TABLE
    assert first["count"] == 43800 and len(first["rows"]) == first["pageSize"] == 12
    assert first["total"]["sales"] == 384411440.96
    second = client.post(URL + "/records", json={**scope, "page": 2}).json()
    assert second["total"] == first["total"]
    assert not any(row in second["rows"] for row in first["rows"])
    last = client.post(URL + "/records", json={**scope, "page": 9999}).json()
    assert last["page"] == 3650 and last["rows"][-1]["date"] == scope["start"]


def test_records_reconcile_group_and_one_day_with_source_values():
    result = ask("今年华东各渠道销售额前2名")["result"]
    best = result["rows"][0]
    scope = {"start": "2026-01-01", "end": "2026-12-31",
             "filters": {"region": ["华东"], "channel": [best["label"]]}}
    group = client.post(URL + "/records", json=scope).json()
    assert group["count"] == 365 * 5 and group["total"] == best["stats"]
    scope["start"] = scope["end"]
    subset = client.post(URL + "/records", json=scope).json()
    assert subset["count"] == 5
    assert sorted(row["category"] for row in subset["rows"]) == sorted(data.DIMENSIONS["category"])
    for row in subset["rows"]:
        assert row["date"] == scope["end"] and row["region"] == "华东" and row["channel"] == best["label"]
    assert round(sum(row["sales"] - row["cost"] for row in subset["rows"]), 2) == subset["total"]["profit"]


def test_records_reject_custom_queries_and_bad_filters_before_db_access():
    scope = {"start": "2026-01-01", "end": "2026-12-31"}
    with patch("app.ask_data.records.reader") as read:
        for override in ({"table": "other"}, {"sql": "SELECT 1"}, {"page": 0}, {"page": True},
                         {"start": "2024-01-01"}, {"end": "2025-12-01"},
                         {"filters": {"region": ["未知"]}}, {"filters": {"channel": []}}):
            assert client.post(URL + "/records", json={**scope, **override}).status_code == 422
        read.assert_not_called()
    with patch("app.ask_data.records.reader", side_effect=pymysql.OperationalError("private")):
        failed = client.post(URL + "/records", json=scope)
    assert failed.status_code == 503 and "private" not in failed.text


def test_metrics_and_yearly_totals():
    catalog = client.get(URL + "/catalog").json()
    assert not catalog["model"]
    assert catalog["dimensions"]["region"] == data.DIMENSIONS["region"]
    assert len(data.demo_rows()) == 43800
    answer = ask("今年各月销售额同比如何？")
    assert answer["engine"] == "local" and not answer["fallback"]
    result = answer["result"]
    assert {key: result["total"][key] for key in ("sales", "orders", "profit", "units", "margin", "average")} == {
        "sales": 205286078.87, "orders": 407255, "profit": 77706397.73,
        "units": 470900, "margin": 37.85, "average": 504.07,
    }
    assert result["change"] == 14.6 and result["previous"]["sales"] == 179125362.09
    assert result["total"]["cost"] == 127579681.14
    assert result["total"]["cost_rate"] == 62.15
    assert len(result["rows"]) == 12 and result["rows"][0]["before"] == 14556098.22
    assert "2026-11" in answer["insights"][0]
    assert measure((0, 0, 0, 0))["average"] is None
    assert change("sales", 100, 0) is None
    assert change("margin", 47.12, 50) == -2.88


@pytest.mark.parametrize(("dataset", "question", "metric", "group", "filter_key", "value", "unit"), [
    ("coffee", "近30天科技园店各饮品售出杯数排名", "units", "category", "region", "科技园店", "杯"),
    ("cinema", "今年上海各影片类型的票房同比如何", "sales", "category", "region", "上海", "元"),
    ("books", "上半年各区域文学图书售出册数", "units", "region", "category", "文学", "册"),
])
def test_separate_datasets_and_record_checks(dataset, question, metric, group, filter_key, value, unit):
    catalog = client.get(URL + "/catalog").json()["datasets"][dataset]
    assert catalog["metrics"][metric][1] == unit
    result = ask(question, dataset=dataset)["result"]
    plan = result["plan"]
    assert plan["dataset"] == dataset and plan["metric"] == metric and plan["group"] == group
    assert plan["filters"] == {filter_key: [value]}
    assert data.DATASETS[dataset].table in result["trace"][0]["sql"]
    scope = {key: plan[key] for key in ("dataset", "filters", "start", "end")}
    records = client.post(URL + "/records", json=scope).json()
    assert records["dataset"] == dataset and records["table"] == data.DATASETS[dataset].table
    assert all(row[filter_key] == value for row in records["rows"])
    assert records["total"] == result["total"]
    followup = ask("按渠道拆分", dataset=dataset, context=plan)["result"]["plan"]
    assert followup["dataset"] == dataset and followup["filters"] == plan["filters"]


def test_dataset_boundaries_are_checked_before_reading():
    plan = local_plan("今年销售额", None).model_dump(mode="json")
    with patch("app.ask_data.query.reader") as read, patch("app.ask_data.records.reader") as browse:
        assert "光影影院" in ask("今年电影票房总计是多少？", dataset="coffee")["clarification"]
        for override in ({"dataset": "coffee", "context": plan}, {"dataset": "other_table"}):
            assert client.post(URL, json={"question": "销售额", **override}).status_code == 422
        for dataset in ("coffee", "other_table"):
            response = client.post(URL + "/records", json={
                "dataset": dataset, "start": "2026-01-01", "end": "2026-12-31", "filters": {"region": ["华东"]},
            })
            assert response.status_code == 422
        read.assert_not_called()
        browse.assert_not_called()


def test_context_top_n_and_denominator():
    plan = ask("第三季度华东地区天猫各品类订单量")["result"]["plan"]
    assert plan["start"] == "2026-07-01" and plan["end"] == "2026-09-30"
    result = ask("换成销售额最高的三个品类", context=plan)["result"]
    assert result["plan"]["filters"] == {"region": ["华东"], "channel": ["天猫"]}
    assert result["count"] == 5 and len(result["rows"]) == 3
    values = [row["value"] for row in result["rows"]]
    assert values == sorted(values, reverse=True)
    assert sum(row["share"] for row in result["rows"]) < 100
    assert result["trace"][0]["params"] == ["2026-07-01", "2026-09-30", "华东", "天猫"]
    assert "华东" not in result["trace"][0]["sql"]
    assert ask("订单量")["result"]["plan"]["filters"] == {}


def test_period_and_point_comparisons_are_distinct():
    result = ask("今年各月销售额环比")["result"]
    assert result["period"] == ["2025-01-01", "2025-12-31"]
    assert result["change"] == 14.6
    assert result["rows"][1]["before"] == result["rows"][0]["value"]
    assert result["rows"][1]["beforeDates"] == ["2026-01-01", "2026-01-31"]
    partial = ask("2026-01-20至2026-02-15各月销售额同比")["result"]
    assert partial["rows"][0]["dates"] == ["2026-01-20", "2026-01-31"]
    assert partial["rows"][1]["beforeDates"] == ["2025-02-01", "2025-02-15"]
    past = ask("2025年各月销售额同比")["result"]
    assert past["change"] is None and past["previous"] is None
    assert all(row["before"] is None for row in past["rows"])


@pytest.mark.parametrize(("question", "start", "end", "compare"), [
    ("本月销售额比上月增加多少", "2026-12-01", "2026-12-31", "previous"),
    ("今年销售额和去年相比如何", "2026-01-01", "2026-12-31", "yoy"),
    ("与上个季度相比，本季度的订单量如何", "2026-10-01", "2026-12-31", "previous"),
    ("上月相比去年同期的销售额", "2026-11-01", "2026-11-30", "yoy"),
    ("11月销量较上个月下降了吗", "2026-11-01", "2026-11-30", "previous"),
    ("今天和昨天比订单量变化了多少", "2026-12-31", "2026-12-31", "previous"),
    ("营业额比上个月多多少", "2026-12-01", "2026-12-31", "previous"),
    ("昨天营业额", "2026-12-30", "2026-12-30", "none"),
    ("本月同比销售额", "2026-12-01", "2026-12-31", "yoy"),
    ("去年11月销售额", "2025-11-01", "2025-11-30", "none"),
])
def test_comparison_words_do_not_replace_current_period(question, start, end, compare):
    plan = local_plan(question, None, "coffee")
    assert (str(plan.start), str(plan.end), plan.compare) == (start, end, compare)


def test_comparison_followup_respects_drilled_month_and_filters():
    plan = local_plan("今年11月京东的订单量", None)
    followup = local_plan("那跟上个月相比呢", plan)
    assert followup.compare == "previous" and followup.metric == "orders"
    assert followup.filters == {"channel": ["京东"]}
    assert (followup.start, followup.end) == (plan.start, plan.end)


def test_explanation_uses_two_read_only_queries_per_period():
    response = ask("11 月销售额为什么环比增长？")
    result = response["result"]
    assert result["period"] == ["2026-10-01", "2026-10-31"]
    assert len(result["trace"]) == 4
    assert result["breakdown"]["dimension"] == "channel"
    assert "天猫" in response["insights"][-1] and "5,029,771.24" in response["insights"][-1]
    with data.reader() as (cursor, _), pytest.raises(sqlite3.OperationalError):
        cursor.execute(f"UPDATE {data.TABLE} SET paid_orders=0")


@pytest.mark.parametrize("q", ["查询库存", "删除订单", "明年营收", "2026年2月30日销售额", "销量最高", "你好", "今年每天的销量"])
def test_unsupported_questions_clarify_without_reading_db(q):
    with patch("app.ask_data.query.reader") as read:
        reply = ask(q)
        assert reply["clarification"] and reply["result"] is None
        read.assert_not_called()


@pytest.mark.parametrize(("q", "metric", "group", "start", "end"), [
    ("华东地区今年哪个品类的销售额最高？", "sales", "category", "2026-01-01", "2026-12-31"),
    ("近30天各渠道订单占比", "orders", "channel", "2026-12-02", "2026-12-31"),
    ("去年第一季度毛利额", "profit", "total", "2025-01-01", "2025-03-31"),
    ("2025年2月客单价趋势", "average", "day", "2025-02-01", "2025-02-28"),
    ("2026-03-20到2026-04-10按天看毛利率", "margin", "day", "2026-03-20", "2026-04-10"),
    ("上月销售量", "units", "total", "2026-11-01", "2026-11-30"),
])
def test_local_planner(q, metric, group, start, end):
    plan = local_plan(q, None)
    assert (plan.metric, plan.group) == (metric, group)
    assert (plan.start, plan.end) == (date.fromisoformat(start), date.fromisoformat(end))


@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setenv("AGENT_BASE_URL", "https://model.example.org/v1")
    monkeypatch.setenv("AGENT_MODEL", "test-agent")
    monkeypatch.setenv("AGENT_API_KEY", "test-secret")
    calls, responses = [], []

    def reply(self, request):
        calls.append(json.loads(request.content))
        message = responses.pop(0)
        if isinstance(message, Exception):
            raise message
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(message)}}]})

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", reply)
    return calls, responses


def test_model_chooses_query_and_drilldown_from_aggregate_only(provider):
    calls, responses = provider
    responses.extend([
        {"tool": "query", "plan": {"metric": "orders", "group": "total", "compare": "yoy",
                                   "start": "2026-10-01", "end": "2026-12-31", "explain": True}},
        {"tool": "breakdown", "dimension": "region"},
    ])
    result = ask("年末成交笔数同比为何变化")
    assert result["engine"] == "model" and not result["fallback"]
    assert result["result"]["breakdown"]["dimension"] == "region"
    assert len(calls) == 2 and "change" in calls[1]["messages"][-1]["content"]
    assert data.TABLE not in str(calls) and "test-secret" not in str(calls) + str(result)
    assert ask("今年销量", mode="local")["engine"] == "local"
    assert len(calls) == 2


def test_model_can_supply_unspoken_metric_names_but_only_from_dictionary(provider):
    calls, responses = provider
    plan = {"metric": "sales", "group": "channel", "compare": "yoy",
            "start": "2026-01-01", "end": "2026-12-31"}
    responses.extend([
        {"tool": "query", "plan": plan, "metrics": ["sales", "missing"]},
        {"tool": "query", "plan": plan, "metrics": ["sales", "orders"]},
    ])
    reply = ask("今年按渠道看卖了多少钱、成交了几笔")
    assert reply["engine"] == "model" and len(calls) == 2
    assert [m["key"] for m in reply["matrix"]["metrics"]] == ["sales", "orders"]


def test_model_cannot_merge_baseline_into_a_requested_month(provider):
    _, responses = provider
    responses.extend([
        {"tool": "query", "plan": {"metric": "sales", "group": "channel", "compare": "yoy",
                                   "start": "2026-10-01", "end": "2026-11-30", "explain": True}},
        {"tool": "finish"},
    ])
    reply = ask("2026 年 11 月销售额环比为什么增长？请按渠道分析。")
    result = reply["result"]
    assert reply["engine"] == "model" and result["total"]["sales"] == 22341339.19
    assert result["plan"]["start"] == "2026-11-01" and result["plan"]["compare"] == "previous"
    assert result["period"] == ["2026-10-01", "2026-10-31"]


def test_model_cannot_switch_the_selected_dataset(provider):
    calls, responses = provider
    responses.extend([
        {"tool": "query", "plan": {"dataset": "books", "metric": "units", "group": "category",
                                   "start": "2026-01-01", "end": "2026-12-31",
                                   "filters": {"region": ["滨江店"]}, "compare": "yoy", "explain": True}},
        {"tool": "breakdown", "dimension": "channel"},
    ])
    reply = ask("滨江店各饮品杯数同比为何变化", dataset="coffee")
    assert reply["engine"] == "model"
    assert all("bf_ask_coffee_demo_v1" in step["sql"] for step in reply["result"]["trace"])
    assert "街角咖啡" in str(calls) and "冲锋衣" not in str(calls)
    assert "杯" in str(reply["insights"]) and "件" not in str(reply["insights"])


def test_bad_model_plan_is_rejected_before_query_and_has_bounded_retry(provider):
    calls, responses = provider
    bad = {"tool": "query", "plan": {"sql": "DROP TABLE x"}}
    responses.extend([bad, bad])
    result = ask("各渠道销售额")
    assert len(calls) == 2 and result["engine"] == "local" and result["fallback"]
    assert "DROP" not in str(result) and "DROP" not in str(calls[1])
    responses.append(httpx.ReadTimeout("test-secret"))
    result = ask("销量")
    assert result["fallback"] and "test-secret" not in str(result)


def test_client_cannot_supply_sql_identifiers_or_unknown_filters():
    plan = local_plan("销售额", None).model_dump(mode="json")
    for overrides in ({"sql": "DELETE FROM users"}, {"group": "password"}, {"filters": {"region": ["华东' OR 1=1"]}}):
        assert client.post(URL, json={"question": "销售额", "context": {**plan, **overrides}}).status_code == 422
    for body in ({"question": " "}, {"question": "x" * 401}, {"question": "销量", "sql": "SELECT 1"}):
        assert client.post(URL, json=body).status_code == 422


def test_mysql_is_read_only_and_auth_failure_is_not_masked(monkeypatch):
    monkeypatch.delenv("ASK_TEST_FIXTURE")
    monkeypatch.setenv("MYSQL_HOST", "mysql.test")
    with patch("app.ask_data.data.mysql_connection") as connect:
        cursor = connect.return_value.__enter__.return_value.cursor.return_value.__enter__.return_value
        cursor.fetchall.return_value = [("背包", 4, 6, 10000, 7000)]
        result = ask("华北各品类销售额")["result"]
        assert result["source"] == "mysql" and result["total"]["sales"] == 100
        assert cursor.execute.call_args_list[0].args == ("START TRANSACTION READ ONLY",)
        sql, params = cursor.execute.call_args_list[1].args
        assert "%s" in sql and "华北" not in sql and params[-1] == "华北"
        connect.side_effect = pymysql.OperationalError(1045, "private")
        response = client.post(URL, json={"question": "订单量"})
        assert response.status_code == 503 and "private" not in response.text


def test_mysql_seed_skips_existing_table_and_checks_row_count(monkeypatch):
    monkeypatch.setenv("MYSQL_HOST", "mysql.test")
    with patch("app.ask_data.seed.mysql_connection") as connect:
        db = connect.return_value.__enter__.return_value
        cursor = db.cursor.return_value.__enter__.return_value
        cursor.fetchone.side_effect = [(0,), (43800,), (43800,), (0,), (12,)]
        assert seed.seed_dataset("outdoor") == 0
        assert seed.seed_dataset("outdoor") == 0
        cursor.executemany.assert_called_once()
        db.commit.assert_called_once()
        assert seed.seed_dataset("outdoor") == 1
        db.rollback.assert_called_once()
