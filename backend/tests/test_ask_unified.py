"""统一入口的路由、指标范围和追问。运行时只用隔离的测试库。"""
import os
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def isolated(monkeypatch):
    for name in list(os.environ):
        if name.startswith(("AGENT_", "ASK_", "MYSQL_")):
            monkeypatch.delenv(name)
    monkeypatch.setenv("ASK_TEST_FIXTURE", "1")


def ask(q, *, deep=False, **params):
    response = client.post("/api/v1/ask" + ("/analyze" if deep else ""),
                           json={"question": q, "mode": "local", **params})
    assert response.status_code == 200
    return response.json()


def follow(reply):
    plan = reply["result"]["plan"]
    return dict(automatic=True, dataset=plan["dataset"], context=plan,
                priorMetrics=[m["key"] for m in reply["matrix"]["metrics"]])


def test_topic_routes_by_fields_and_reuses_period_aggregates():
    a = ask("今年湖畔店各渠道营业额、订单量和客单价同比如何？")
    result = a["result"]
    assert a["routing"]["name"] == "街角咖啡"
    assert result["plan"]["filters"]["region"] == ["湖畔店"]
    assert len(result["trace"]) == 2
    matrix = a["matrix"]
    assert [m["key"] for m in matrix["metrics"]] == ["sales", "orders", "average"]
    assert len(matrix["rows"]) == 3
    for r, item in zip(result["rows"], matrix["rows"]):
        assert r["label"] == item["label"]
        assert item["cells"][1]["before"] == r["previousStats"]["orders"]
        assert item["cells"][2]["value"] == r["stats"]["average"]
    assert matrix["metrics"][2]["value"] == result["total"]["average"]
    assert any("量价对称分解" in line for line in matrix["insights"])
    scope = {**result["plan"], "group": "month", "metrics": ["sales", "orders", "average"]}
    response = client.post("/api/v1/ask/explore", json=scope)
    assert response.status_code == 200
    drilled = response.json()
    assert len(drilled["matrix"]["rows"]) == 12
    assert drilled["matrix"]["metrics"] == matrix["metrics"]
    assert "metrics" not in drilled["result"]["plan"]
    assert client.post("/api/v1/ask/explore", json={**scope, "metrics": ["unknown"]}).status_code == 422


def test_follow_up_adds_metrics_and_does_not_leak_between_sources():
    a = ask("今年咖啡各门店营业额和订单量同比")
    b = ask("再加上客单价和毛利率", **follow(a))
    c = ask("只看湖畔店，按渠道拆分", **follow(b))
    assert [m["key"] for m in c["matrix"]["metrics"]] == ["sales", "orders", "average", "margin"]
    assert c["matrix"]["group"] == "渠道"
    margin = c["matrix"]["metrics"][-1]
    assert margin["unit"] == "%" and margin["change"] == margin["delta"]
    d = ask("书店各图书分类的销售额和售出册数", **follow(c))
    assert d["result"]["plan"]["dataset"] == "books" and not d["result"]["plan"]["filters"]
    assert [m["key"] for m in d["matrix"]["metrics"]] == ["sales", "units"]


def test_deep_overview_and_shared_place_names():
    a = ask("今年各渠道经营情况同比如何")
    assert len(a["matrix"]["metrics"]) == 4
    assert a["report"]["checked"] and a["matrix"]["insights"]
    b = ask("只看华东", **follow(a))
    assert b["routing"]["name"] == "山野户外"
    assert b["result"]["total"]["sales"] == 65526321.96


def test_ambiguous_business_and_untrusted_prior_are_not_submitted():
    with patch("app.ask_data.unified.answer") as execute:
        assert "独立业务" in ask("今年咖啡和影院的营收对比")["clarification"]
        execute.assert_not_called()
    a = ask("今年各月销售额和订单量同比")
    params = follow(a)
    params["priorMetrics"] = ["unknown@foo.bar"]
    assert "业务字典" in ask("改为按品类", **params)["clarification"]
    assert "切换" in ask("今年影院票房", dataset="outdoor")["clarification"]


def test_full_metric_report_inherits_the_scope_and_checks_inverse_trends():
    a = ask("2026年户外各渠道全部指标同比，生成图文报告")
    keys = [m["key"] for m in a["matrix"]["metrics"]]
    assert len(keys) == len(set(keys)) > 6 and "profit_order" in keys
    events = a["report"]["study"]["events"]
    assert events[0]["kind"] == "trend" and len(events[0]["points"]) == 12
    assert any(e["kind"] == "detail" for e in events)
    assert events[-1]["kind"] == "contrast" and events[-1]["name"] == "毛利率"
    assert "天猫" in events[-1]["takeaway"]
    assert a["report"]["checked"]
    b = ask("只看华东，按品类拆分", **follow(a))
    assert [m["key"] for m in b["matrix"]["metrics"]] == keys
    c = ask("基于上轮结果生成图文分析报告", **follow(b))
    assert c["engine"] == "direct" and c["report"]["checked"]
    assert c["matrix"]["metrics"] == b["matrix"]["metrics"]
    assert c["result"]["plan"]["filters"] == {"region": ["华东"]}


def test_explicit_order_drills_into_the_winning_group():
    a = ask("今年先按渠道看销售额同比，再按品类拆分增长最大的渠道，生成图文报告")
    events = a["report"]["study"]["events"]
    assert [e["kind"] for e in events] == ["trend", "segment", "detail"]
    first = events[1]
    lead = max(first["points"], key=lambda p: p["value"] - p["before"])
    assert lead["label"] in events[2]["title"] and "品类" in events[2]["title"]
    assert round(sum(p["value"] for p in events[2]["points"]), 2) == lead["value"]


def test_replay_single_metric_without_a_model_keeps_dates_and_filters():
    a = ask("2026年11月天猫销售额环比")
    plan = a["result"]["plan"]
    b = ask("生成图文报告", context=plan)
    assert b["result"]["plan"] == plan and b["report"]["study"]["events"]


def test_adaptive_probe_follows_negative_groups_and_stops_when_flat():
    from app.ask_data.inquiry import Inquiry
    calls = []

    def probe(axis, path, parent, title):
        calls.append((axis, path))
        if path:
            return [{"label": "A", "value": 8, "before": 12}]
        return [{"label": "甲", "value": 100, "before": 10}, {"label": "乙", "value": 8, "before": 12}]

    axes = {"region": "区域", "channel": "渠道"}
    inquiry = Inquiry("销售额", "元", "decline", True)
    inquiry.investigate(axes, probe)
    assert calls[-1] == ("channel", {"region": "乙"})
    assert "一个有效分组" in inquiry.stop
    flat = Inquiry("销售额", "元", "change", True)
    flat.investigate(axes, lambda *args: [dict(p, before=p["value"]) for p in probe(*args)])
    assert "持平" in flat.stop
    assert all(e["kind"] != "detail" for e in flat.events)
