import json
import os
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app import workflow
from app.main import app

client = TestClient(app)
ROOT = "/api/v1/workflow/"


@pytest.fixture(autouse=True)
def isolate_workflow_db(monkeypatch, tmp_path):
    if not os.getenv("RUSTFS_BUCKET"):
        pytest.skip("工作流示例联调需要配置 RustFS")
    monkeypatch.setenv("WORKFLOW_DB_PATH", str(tmp_path / "workflow.sqlite3"))
    monkeypatch.delenv("MYSQL_HOST", raising=False)
    with client:
        yield


def test_failed_transaction_logs_code_without_exposing_database_path(monkeypatch, tmp_path, caplog):
    monkeypatch.setenv("WORKFLOW_DB_PATH", str(tmp_path / "private-directory" / "db.sqlite3"))
    response = client.post(ROOT + "sessions")
    assert response.status_code == 503
    assert "SQLITE_CANTOPEN" in caplog.text
    assert "private-directory" not in caplog.text + response.text


def test_restore_saved_flow_and_approve_across_separate_clients():
    data = session()
    key = data["sessionId"]
    payload = dict(sessionId=key, roleId="product", name="版本发布",
                   inputs={"事项": "三月版本", "优先级": "中", "发起人": "乔砚秋"},
                   steps=[dict(id=1, kind="approval", title="确认{{事项}}", to="裴照川"),
                          dict(id=2, kind="message", to="{{发起人}}", text="已批准{{事项}}")])
    saved = client.post(ROOT + "configs", json=payload)
    assert saved.status_code == 200
    config = saved.json()["activeConfigId"]
    assert saved.json()["activeRunId"] is None
    assert client.post(ROOT + "runs", json=dict(sessionId=session()["sessionId"], templateId=config,
                                               roleId="product", priority="中")).status_code == 404
    pending = run(key, config, priority="中")
    assigned = decide(key, pending, "lead", "transfer", toRoleId="qa").json()["runs"][0]
    restored = TestClient(app).post(ROOT + "sessions", json={"sessionId": key}).json()
    assert restored["activeConfigId"] == config and restored["activeRunId"] == pending["id"]
    assert restored["runs"] == [assigned, *data["runs"]]
    payload["steps"][1]["text"] = "新版本"
    changed = client.post(ROOT + "configs", json=payload).json()
    assert changed["activeConfigId"] != config
    completed = decide(key, assigned, "qa").json()["runs"][0]
    assert completed["events"][-1]["delivery"]["text"] == "已批准三月版本"
    assert completed["version"] == 2
    assert [d["action"] for d in completed["decisions"]] == ["transfer", "approve"]
    assert client.post(ROOT + "sessions", json={"sessionId": key}).json()["runs"][0] == completed


def session():
    response = client.post(ROOT + "sessions")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    return response.json()


def run(key, template="request", actor="product", priority="高"):
    payload = dict(sessionId=key, templateId=template, roleId=actor, priority=priority)
    response = client.post(ROOT + "runs", json=payload)
    assert response.status_code == 200
    return response.json()["runs"][0]


def test_configured_roles_and_seeds():
    data = session()
    assert data["roles"] == client.get(ROOT + "catalog").json()["roles"]
    assert {role["id"] for role in data["roles"]} == {"product", "design", "lead", "qa"}
    assert all(item["sample"] for item in data["runs"])
    assert {receipt["roleId"] for item in data["runs"] for receipt in item["receipts"]} == set(workflow.roster().roles)


def test_legacy_workspace_resolves_renamed_roles_without_editing_user_text():
    key = session()["sessionId"]
    pending = run(key, "release")
    # 还原首版工作区的存储格式，包含正在等待审批的实例和已投递的示例。
    def legacy(raw):
        data = json.loads(raw)
        data.pop("roleNames", None)
        return (json.dumps(data, ensure_ascii=False).replace("乔砚秋", "林小满").replace("闻叙白", "陈屿")
                .replace("裴照川", "周宁").replace("唐见微", "沈舟"))

    with workflow.store.transaction(write=True) as db:
        db.create_function("legacy", 1, legacy)
        db.execute("UPDATE workflow_configs SET definition=legacy(definition) WHERE space_id=?", (key,))
        db.execute("UPDATE workflow_instances SET state=legacy(state) WHERE space_id=?", (key,))
        db.execute("""UPDATE workflow_configs SET definition=json_set(definition, '$.steps[3].text', ?)
                      WHERE space_id=? AND id='release'""", ("周宁的资料已交给 {{发起人}}", key))

    restored = client.post(ROOT + "sessions", json={"sessionId": key}).json()
    current = restored["runs"][0]
    assert current["id"] == pending["id"]
    assert current["events"][-1]["detail"] == "等待 裴照川 审批"
    assert current["inputs"]["发起人"] == "乔砚秋"
    release = next(item for item in restored["templates"] if item["id"] == "release")
    assert release["steps"][1]["yes"][0]["to"] == "唐见微"
    sample = next(item for item in restored["runs"] if item["inputs"]["事项"] == "会员中心改版")
    assert "乔砚秋" in sample["events"][1]["delivery"]["text"]
    assert sample["events"][-1]["delivery"]["to"] == "闻叙白"
    review = decide(key, current, "lead").json()["runs"][0]
    assert review["pending"]["assigneeId"] == "qa"
    done = decide(key, review, "qa").json()["runs"][0]
    assert done["events"][-1]["delivery"]["text"] == "周宁的资料已交给 乔砚秋"
    assert [item["roleId"] for item in done["receipts"]] == ["design", "product"]
    assert run(key, "release")["pending"]["assigneeId"] == "lead"


def test_role_variables_conditional_delivery_and_previous_run_retained():
    data = session()
    key = data["sessionId"]
    high = run(key)
    assert [event["id"] for event in high["events"]] == [0, 1, 2, 3]
    assert high["events"][2]["side"] == "yes"
    todo = high["events"][3]["delivery"]
    assert todo["to"] == "闻叙白" and "乔砚秋" in todo["text"]
    assert todo["due"] - high["events"][0]["time"] == 86400000
    low = run(key, actor="qa", priority="低")
    assert low["events"][2]["side"] == "no" and low["events"][-1]["delivery"]["to"] == "唐见微"
    assert [r["roleId"] for r in low["receipts"]] == ["product", "design", "qa"]
    result = client.post(ROOT + "snapshot", json={"sessionId": key}).json()
    assert result["runs"] == [low, high, *data["runs"]]
    assert client.post(ROOT + "receipts", json=dict(sessionId=key, runId=high["id"], nodeId=3,
                                                   roleId="design", handled=True)).status_code == 200


def test_group_read_is_independent_and_todo_requires_assignee():
    key = session()["sessionId"]
    latest = run(key)
    payload = dict(sessionId=key, runId=latest["id"], nodeId=1, roleId="product", handled=True)
    read = client.post(ROOT + "receipts", json=payload).json()["runs"][0]
    assert [row["roleId"] for row in read["receipts"] if row["handledAt"]] == ["product"]
    assert client.post(ROOT + "receipts", json=payload).json()["runs"][0] == read
    payload["nodeId"] = 3
    assert client.post(ROOT + "receipts", json=payload).status_code == 403
    payload["roleId"] = "design"
    assert client.post(ROOT + "receipts", json=payload).status_code == 200
    updated = client.post(ROOT + "snapshot", json={"sessionId": key}).json()["runs"][0]
    assert updated["receipts"][-1]["handledAt"] is not None
    payload["handled"] = False
    assert client.post(ROOT + "receipts", json=payload).json()["runs"][0] == read
    payload["sessionId"] = session()["sessionId"]
    assert client.post(ROOT + "receipts", json=payload).status_code == 404


def test_presets_and_clock():
    key = session()["sessionId"]
    meeting = run(key, "meeting", "lead")
    assert len(meeting["receipts"]) == 8
    assert meeting["events"][3]["time"] - meeting["events"][1]["time"] == 1800000
    review = run(key, "review", "qa")
    assert review["events"][1]["delivery"]["to"] == "唐见微"
    assert review["receipts"] == [{"roleId": "qa", "nodeId": 1, "handledAt": None}]


def test_predefined_recipients_follow_actor_and_do_not_mutate_template():
    data = session()
    assert data["groups"]["project-team"] == "项目组"
    payload = dict(sessionId=data["sessionId"], roleId="lead", templateId="request", priority="高")
    chosen = {"notice": "project-team", "assignee": "qa"}
    current = client.post(ROOT + "runs", json={**payload, "targets": chosen}).json()["runs"][0]
    assert [r["roleId"] for r in current["receipts"] if r["nodeId"] == 1] == list(workflow.roster().roles)
    assert current["events"][-1]["delivery"]["to"] == "唐见微"
    assert current["receipts"][-1]["roleId"] == "qa"
    for invalid in ({"assignee": "project-team"}, {"notice": "任意文本"}, {"start": "qa"}, {"reply": "unknown"}):
        assert client.post(ROOT + "runs", json={**payload, "targets": invalid}).status_code == 422
    state = client.post(ROOT + "snapshot", json={"sessionId": data["sessionId"]}).json()
    assert state["runs"][0] == current
    chosen = {"notice": "design", "assignee": "actor"}
    another = client.post(ROOT + "runs", json={**payload, "targets": chosen}).json()["runs"][0]
    assert [r["roleId"] for r in another["receipts"]] == ["design", "lead"]
    assert run(data["sessionId"])["events"][-1]["delivery"]["to"] == "闻叙白"
    assert client.get(ROOT + "catalog").json()["templates"] == data["templates"]


def test_no_arbitrary_content_or_unknown_roles():
    payload = dict(sessionId=session()["sessionId"], roleId="product", templateId="review", priority="中")
    for field in ("steps", "inputs", "to", "text", "title"):
        assert client.post(ROOT + "runs", json={**payload, field: "unexpected"}).status_code == 422
    for field in ("roleId", "templateId"):
        assert client.post(ROOT + "runs", json={**payload, field: "unknown"}).status_code == 404
    assert client.post(ROOT + "runs", json={**payload, "priority": "unknown"}).status_code == 422
    payload["sessionId"] = "0" * 32
    assert client.post(ROOT + "runs", json=payload).status_code == 410


def decide(key, instance, role, action="approve", **extra):
    payload = dict(sessionId=key, runId=instance["id"], nodeId=instance["pending"]["nodeId"],
                   version=instance["version"], roleId=role, action=action)
    return client.post(ROOT + "decisions", json={**payload, **extra})


def test_approval_blocks_delivery_and_resumes_once_at_the_next_node():
    key = session()["sessionId"]
    pending = run(key, "release", priority="中")
    assert pending["status"] == "waiting" and pending["pending"]["assigneeId"] == "lead"
    assert [e["kind"] for e in pending["events"]] == ["trigger", "approval"]
    assert pending["receipts"] == []
    assert decide(key, pending, "design").status_code == 403
    complete = decide(key, pending, "lead").json()["runs"][0]
    assert complete["status"] == "completed" and complete["pending"] is None
    assert [e["kind"] for e in complete["events"]] == ["trigger", "approval", "branch", "todo", "message"]
    assert [r["roleId"] for r in complete["receipts"]] == ["design", "product"]
    assert decide(key, pending, "lead").status_code == 409
    assert client.post(ROOT + "snapshot", json={"sessionId": key}).json()["runs"][0] == complete


def test_only_actor_can_withdraw_and_only_assignee_can_reject_with_independent_runs():
    key = session()["sessionId"]
    first = run(key, "release")
    second = run(key, "release")
    run(key)
    assert decide(key, first, "lead", "withdraw").status_code == 403
    assert decide(key, second, "product", "reject").status_code == 403
    assert decide(session()["sessionId"], first, "product", "withdraw").status_code == 404
    assert decide(key, first, "product", "withdraw").status_code == 200
    assert decide(key, second, "lead", "reject").status_code == 200
    state = client.post(ROOT + "snapshot", json={"sessionId": key}).json()
    by_id = {item["id"]: item for item in state["runs"]}
    for instance, status in [(first, "withdrawn"), (second, "rejected")]:
        ended = by_id[instance["id"]]
        assert ended["status"] == status and ended["pending"] is None
        assert len(ended["events"]) == 2 and not ended["receipts"]
        assert decide(key, instance, "lead").status_code == 409


def test_transfer_while_waiting_protects_the_new_assignee_and_second_stage():
    key = session()["sessionId"]
    first = run(key, "release")
    for extra in ({}, {"toRoleId": "lead"}, {"toRoleId": "unknown"}, {"toRoleId": "design-team"}):
        assert decide(key, first, "lead", "transfer", **extra).status_code == 422
    assert decide(key, first, "lead", toRoleId="qa").status_code == 422
    assert decide(key, first, "lead", note="自定义意见").status_code == 422
    assigned = decide(key, first, "lead", "transfer", toRoleId="design").json()["runs"][0]
    assert assigned["pending"]["assigneeId"] == "design" and assigned["receipts"] == []
    assert decide(key, assigned, "lead").status_code == 403
    assert decide(key, first, "design").status_code == 409
    second = decide(key, assigned, "design").json()["runs"][0]
    assert second["pending"]["assigneeId"] == "qa" and second["receipts"] == []
    assert [e["id"] for e in second["events"]] == [0, 1, 2, 3]
    assert decide(key, second, "qa", nodeId=1).status_code == 409
    final = decide(key, second, "qa").json()["runs"][0]
    assert [d["roleId"] for d in final["decisions"]] == ["lead", "design", "qa"]
    assert final["status"] == "completed" and [e["id"] for e in final["events"]] == list(range(6))
    assert final["events"][4]["delivery"]["due"] - final["decisions"][-1]["time"] == 14400000


def test_approval_targets_and_history_survive_more_than_sixteen_instances():
    key = session()["sessionId"]
    payload = dict(sessionId=key, templateId="release", roleId="qa", priority="中")
    for invalid in ({"reviewer": "project-team"}, {"checker": "unknown"}):
        assert client.post(ROOT + "runs", json={**payload, "targets": invalid}).status_code == 422
    config = dict(reviewer="design", assignee="lead", reply="actor")
    pending = client.post(ROOT + "runs", json={**payload, "targets": config}).json()["runs"][0]
    assert pending["pending"]["assigneeId"] == "design"
    for _ in range(17):
        run(key, "release")
    runs = decide(key, pending, "design").json()["runs"]
    finished = next(item for item in runs if item["id"] == pending["id"])
    assert [receipt["roleId"] for receipt in finished["receipts"]] == ["lead", "qa"]
    assert len([item for item in runs if not item["sample"]]) == 18


def test_atomic_save_run_validation_and_rollback():
    data = session()
    key = data["sessionId"]
    payload = dict(sessionId=key, name="分支审批", roleId="product", run=True,
                   inputs={"事项": "安装", "优先级": "低", "发起人": "乔砚秋"},
                   steps=[dict(id=1, kind="branch", field="优先级", operator="等于", value="高",
                               yes=[dict(id=2, kind="approval", to="裴照川", title="验收")], no=[])])
    assert client.post(ROOT + "configs", json=payload).status_code == 422
    payload["inputs"]["优先级"] = "高"
    node = payload["steps"][0]["yes"][0]
    for field, invalid in [("id", 1), ("to", "产品设计群"), ("kind", "unknown"), ("title", " ")]:
        original = node[field]
        node[field] = invalid
        assert client.post(ROOT + "configs", json=payload).status_code == 422
        node[field] = original
    assert client.post(ROOT + "sessions", json={"sessionId": key}).json() == data
    fresh = client.post(ROOT + "configs", json=payload).json()
    assert fresh["activeRunId"] == fresh["runs"][0]["id"]
    assert fresh["runs"][0]["pending"]["nodeId"] == 2
    assert len(fresh["templates"]) == len(data["templates"]) + 1


def test_storage_error_does_not_start_an_ephemeral_session(monkeypatch, tmp_path):
    monkeypatch.setenv("WORKFLOW_DB_PATH", str(tmp_path))
    assert client.post(ROOT + "sessions").status_code == 503


def test_concurrent_decisions_commit_exactly_one_transition():
    key = session()["sessionId"]
    pending = run(key, "release", priority="中")
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda _: decide(key, pending, "lead").status_code, range(4)))
    assert sorted(results) == [200, 409, 409, 409]
    current = client.post(ROOT + "sessions", json={"sessionId": key}).json()["runs"][0]
    assert len(current["decisions"]) == 1 and len(current["receipts"]) == 2
