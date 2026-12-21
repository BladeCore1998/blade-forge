from sqlite3 import OperationalError

import pytest

from fastapi.testclient import TestClient

from app import brief_demo, main

client = TestClient(main.app)


def test_orders_exclude_cancelled_and_count_each_order_once():
    response = client.get("/api/v1/brief/sql/orders")
    assert response.status_code == 200
    result = response.json()
    assert result["report"] == "orders"
    assert "COUNT(DISTINCT o.id)" in result["sql"]
    rows = result["rows"]
    assert len(rows) == 8
    assert rows[0] == {
        "月份": "1 月", "渠道": "线上", "区域": "华东",
        "销售额": 1000, "订单量": 2, "销量": 19,
    }
    assert sum(row["订单量"] for row in rows) == 9
    assert sum(row["销售额"] for row in rows) == 5038.5
    assert sum(row["销量"] for row in rows) == 101
    assert sum(row["销售额"] for row in rows if row["渠道"] == "线上") == 3718.5


def test_categories_reconcile_with_orders_and_are_repeatable():
    url = "/api/v1/brief/sql/categories"
    result = client.get(url).json()
    assert result == client.get(url).json()
    assert "JOIN products" in result["sql"]
    rows = result["rows"]
    assert len(rows) == 11
    assert {
        name: sum(row["销售额"] for row in rows if row["品类"] == name)
        for name in ("文学", "科技", "少儿")
    } == {"文学": 1528.5, "科技": 2210, "少儿": 1300}
    assert sum(row["销量"] for row in rows) == 101


def test_only_predefined_get_queries_are_served():
    assert client.get("/api/v1/brief/sql/missing").status_code == 404
    assert client.post("/api/v1/brief/sql/orders", json={}).status_code == 405
    assert client.get("/api/v1/brief/sql/orders?sql=ignored").json() == client.get(
        "/api/v1/brief/sql/orders"
    ).json()


def test_demo_query_cannot_modify_the_seed(monkeypatch):
    monkeypatch.setitem(brief_demo.QUERIES, "orders", "UPDATE orders SET status = 'paid'")
    with pytest.raises(OperationalError, match="readonly"):
        brief_demo.query_demo("orders")


def test_sql_unavailable_does_not_break_site(monkeypatch):
    def offline(_):
        raise OperationalError("internal detail")

    monkeypatch.setattr(main, "query_demo", offline)
    result = client.get("/api/v1/brief/sql/orders")
    assert result.status_code == 503
    assert "internal detail" not in result.text
    assert client.get("/api/v1/ready").status_code == 200
