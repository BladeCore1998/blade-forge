"""按工作区隔离已保存的流程版本、实例、投递与审批记录。"""

from copy import deepcopy
from time import time
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from . import workflow_store as store
from .workflow_roster import render_text, roster


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SessionRequest(StrictModel):
    sessionId: str = Field(pattern=r"^[0-9a-f]{32}$")


Text = Annotated[str, Field(min_length=1, max_length=500, pattern=r"\S")]
Priority = Literal["高", "中", "低"]


class Inputs(StrictModel):
    事项: Text
    发起人: Text
    优先级: Priority


class Node(StrictModel):
    id: int = Field(strict=True, ge=1, le=2147483647)


class Destination(Node):
    to: Text
    targetKey: str | None = Field(default=None, max_length=40)


class Message(Destination):
    kind: Literal["message"]
    text: str = Field(min_length=1, max_length=4000, pattern=r"\S")


class Todo(Destination):
    kind: Literal["todo"]
    title: Text
    text: str = Field(max_length=4000)
    hours: int = Field(strict=True, ge=0, le=168)


class Approval(Destination):
    kind: Literal["approval"]
    title: Text


class Delay(Node):
    kind: Literal["delay"]
    minutes: str = Field(pattern=r"^[0-9]{1,5}$")


Action = Annotated[Message | Todo | Approval | Delay, Field(discriminator="kind")]


class Branch(Node):
    kind: Literal["branch"]
    field: Literal["事项", "优先级", "发起人"]
    operator: Literal["等于", "不等于", "包含"]
    value: Text
    yes: list[Action] = Field(max_length=60)
    no: list[Action] = Field(max_length=60)


class ConfigRequest(SessionRequest):
    name: str = Field(min_length=1, max_length=50, pattern=r"\S")
    roleId: str = Field(max_length=40)
    inputs: Inputs
    steps: list[Annotated[Message | Todo | Approval | Delay | Branch, Field(discriminator="kind")]] = Field(
        min_length=1, max_length=60)
    run: bool = Field(default=False, strict=True)


class RunRequest(SessionRequest):
    templateId: str = Field(max_length=40)
    roleId: str = Field(max_length=40)
    priority: Priority
    targets: dict[str, str] = Field(default_factory=dict, max_length=60)


class NodeRequest(SessionRequest):
    runId: str = Field(max_length=48)
    nodeId: int = Field(strict=True, ge=1)
    roleId: str = Field(max_length=40)


class DecisionRequest(NodeRequest):
    version: int = Field(strict=True, ge=0)
    action: Literal["approve", "reject", "transfer", "withdraw"]
    toRoleId: str | None = Field(default=None, max_length=40)


class ReceiptRequest(NodeRequest):
    handled: bool = Field(strict=True)


def catalog() -> dict:
    return {"roles": roster().demo["roles"], "groups": roster().groups, "templates": roster().demo["templates"]}


def _configuration(request: ConfigRequest) -> dict:
    if request.roleId not in roster().roles:
        raise HTTPException(404, "未找到发起角色")
    inputs = {k: v.strip() for k, v in request.inputs.model_dump().items()}
    if inputs["发起人"] == roster().roles[request.roleId]["name"]:
        del inputs["发起人"]
    steps = [step.model_dump() for step in request.steps]
    nodes = []
    for step in steps:
        nodes.append(step)
        if step["kind"] == "branch":
            step["value"] = step["value"].strip()
            nodes.extend(step["yes"] + step["no"])
    if len(nodes) > 60 or len({node["id"] for node in nodes}) != len(nodes):
        raise HTTPException(422, "工作流最多 60 个操作节点，编号不能重复")
    if not any("to" in node for node in nodes):
        raise HTTPException(422, "请添加消息、待办或审批节点")
    for node in nodes:
        if node["kind"] == "delay" and not 1 <= int(node["minutes"]) <= 10080:
            raise HTTPException(422, "等待时间应为 1 到 10080 分钟")
        if "to" in node:
            node["to"] = node["to"].strip()
            if node["kind"] == "approval" and node["to"] not in {role["name"] for role in roster().roles.values()}:
                raise HTTPException(422, "请选择名册中的审批人")
            # 每个保存版本重新分配投递键，不能借用其他节点的改派选项。
            node["targetKey"] = "node_" + str(node["id"])
    return {"id": "CFG-" + uuid4().hex, "name": request.name.strip(),
            "savedAt": int(time() * 1000), "inputs": inputs, "steps": steps,
            "icon": "approval" if any(n["kind"] == "approval" for n in nodes) else steps[0]["kind"],
            "description": f"{inputs['事项']} · {len(nodes) + 1} 个节点"}


def _resolve_targets(template: dict, choices: dict[str, str]) -> dict[str, str]:
    # 只识别当前模板预先声明的投递位置，未命中的分支也要校验。
    allowed = {}
    for step in template["steps"]:
        nodes = step["yes"] + step["no"] if step["kind"] == "branch" else [step]
        for node in nodes:
            if "targetKey" in node:
                allowed[node["targetKey"]] = node["kind"]
    for key, value in choices.items():
        if key not in allowed or value not in roster().targets or (allowed[key] != "message" and value in roster().groups):
            raise HTTPException(422, "请选择模板支持的接收人或执行人")
    return {key: roster().targets[value] for key, value in choices.items()}


def _run(template: dict, actor: str, priority: str, start: int, subject: str | None = None,
         *, targets: dict[str, str] | None = None) -> dict:
    inputs = {"发起人": roster().roles[actor]["name"], **template["inputs"], "优先级": priority}
    if subject is not None:
        inputs["事项"] = subject
    run = {
        "id": "WF-" + uuid4().hex[:12].upper(), "templateId": template["id"], "name": template["name"],
        "actorId": actor, "sample": subject is not None, "inputs": inputs,
        "targets": _resolve_targets(template, targets or {}), "choices": targets or {},
        "events": [{"id": 0, "kind": "trigger", "detail": inputs["事项"], "time": start}],
        "receipts": [], "decisions": [], "version": 0, "pending": None,
    }
    _advance(run, template, start)
    return run


def _advance(run: dict, template: dict, clock: int) -> None:
    """每个已执行节点对应一个事件。根据上次分支结果定位下一步，不重放投递。"""
    inputs, events = run["inputs"], run["events"]
    steps = template["steps"]

    def render(value: str) -> str:
        return render_text(value, inputs)

    def execution_path():
        for step in steps:
            yield step
            if step["kind"] == "branch":
                # 到这里时分支必已执行，后续节点仍可在支路中挂起。
                side = next(event["side"] for event in events if event["id"] == step["id"])
                yield from step[side]

    cursor = len(events)
    for index, node in enumerate(execution_path(), start=1):
        if index < cursor:
            continue
        kind = node["kind"]
        event = {"id": node["id"], "kind": kind, "time": clock}
        if kind == "branch":
            actual, op, expected = inputs[node["field"]], node["operator"], node["value"]
            matched = {"等于": actual == expected, "不等于": actual != expected, "包含": expected in actual}[op]
            side = "yes" if matched else "no"
            label = "满足条件" if matched else "其他情况"
            events.append({**event, "side": side, "detail": f"{node['field']} {op} {expected} · {label}"})
        elif kind == "delay":
            clock += int(node["minutes"]) * 60000
            events.append({**event, "time": clock, "detail": f"快进 {node['minutes']} 分钟"})
        else:
            target = render(run["targets"].get(node.get("targetKey"), node["to"]))
            if kind == "approval":
                assignee = next((key for key, role in roster().roles.items() if role["name"] == target), None)
                if not assignee:
                    raise HTTPException(500, "模拟模板的审批人未配置")
                title = render(node["title"])
                run["status"] = "waiting"
                run["pending"] = {"nodeId": node["id"], "assigneeId": assignee, "title": title}
                events.append({**event, "title": title, "detail": f"等待 {target} 审批"})
                return
            delivery = {"to": target, "text": render(node["text"])}
            if kind == "todo":
                delivery["title"] = render(node["title"])
                if node["hours"]:
                    delivery["due"] = clock + node["hours"] * 3600000
            action = "指派给" if kind == "todo" else "发送至"
            events.append({**event, "detail": f"{action} {target}", "delivery": delivery})
            recipients = [role["id"] for role in roster().roles.values()
                          if role["name"] == target or (kind == "message" and target in role["groups"])]
            if not recipients:
                if not template.get("savedAt"):
                    raise HTTPException(500, "模拟模板的接收人未配置")
                events[-1]["detail"] += " · 名册外，仅预览"
            for role_id in recipients:
                run["receipts"].append({"nodeId": node["id"], "roleId": role_id, "handledAt": None})
    run["status"] = "completed"
    if not any(event["kind"] in ("message", "todo", "approval") for event in events):
        raise HTTPException(422, "当前路径没有消息、待办或审批，请调整输入")


def _decide(run: dict, template: dict, request: DecisionRequest) -> dict:
    pending = run["pending"]
    if not pending or pending["nodeId"] != request.nodeId or request.version != run["version"]:
        raise HTTPException(409, "审批任务已更新，请刷新后重试")
    permitted = run["actorId"] if request.action == "withdraw" else pending["assigneeId"]
    if request.roleId != permitted:
        raise HTTPException(403, "当前角色无权处理此审批")
    target = request.toRoleId
    if request.action == "transfer":
        if target not in roster().roles or target == request.roleId:
            raise HTTPException(422, "请选择其他审批人")
    elif target is not None:
        raise HTTPException(422, "仅转交时可指定其他审批人")
    # 续跑成功后再替换旧实例，异常不会留下部分投递或丢失待审任务。
    updated = deepcopy(run)
    event = updated["events"][-1]
    decisions = updated["decisions"]
    clock = max(event["time"], decisions[-1]["time"] if decisions else 0, int(time() * 1000))
    updated["version"] += 1
    decision = {"nodeId": request.nodeId, "roleId": request.roleId, "action": request.action, "time": clock}
    decisions.append(decision)
    if target:
        decision["toRoleId"] = target
        updated["pending"]["assigneeId"] = target
        event["detail"] = f"等待 {roster().roles[target]['name']} 审批"
        return updated
    updated["pending"] = None
    result = {"approve": "已通过", "reject": "已驳回", "withdraw": "已撤回"}[request.action]
    event["detail"] = f"{roster().roles[request.roleId]['name']} {result}"
    if request.action == "approve":
        _advance(updated, template, clock)
    else:
        updated["status"] = "rejected" if request.action == "reject" else "withdrawn"
    return updated


def _receipt(run: dict, request: ReceiptRequest) -> None:
    receipt = next((item for item in run["receipts"]
                    if item["nodeId"] == request.nodeId and item["roleId"] == request.roleId), None)
    if not receipt:
        raise HTTPException(403, "当前角色未收到该消息或待办")
    if request.handled and receipt["handledAt"] is None:
        delivered = next(item["time"] for item in run["events"] if item["id"] == request.nodeId)
        receipt["handledAt"] = max(delivered, int(time() * 1000))
    elif not request.handled:
        receipt["handledAt"] = None


def _workspace(db, key: str) -> dict:
    row = db.execute("SELECT active_config, active_run FROM workflow_spaces WHERE id=?", (key,)).fetchone()
    if not row:
        raise HTTPException(410, "工作区不存在，请重新连接")
    return {"sessionId": key, "activeConfigId": row[0], "activeRunId": row[1],
            "roles": roster().demo["roles"], "groups": roster().groups, "templates": store.definitions(db, key),
            "runs": store.instances(db, key)}


def start_session(request: SessionRequest | None = None) -> dict:
    # 在打开数据库事务前准备共享名册，慢速对象存储不会阻塞其他工作区的写入。
    model = roster()
    with store.transaction(write=request is None) as db:
        if request:
            return _workspace(db, request.sessionId)
        key = uuid4().hex
        db.execute("INSERT INTO workflow_spaces (id) VALUES (?)", (key,))
        for template in model.demo["templates"]:
            store.save_definition(db, key, template)
        start = int(time() * 1000)
        for row in reversed(model.demo["samples"]):
            sample = _run(model.templates[row["template"]], row["actor"], row["priority"],
                          start - row["minutesAgo"] * 60000, row["subject"], targets=row.get("targets"))
            store.insert_instance(db, key, sample)
        return _workspace(db, key)


def snapshot(request: SessionRequest) -> dict:
    """当前审批、版本检查、续跑、回执和决策日志共享事务，跨进程重复提交只生效一次。"""
    roster()
    key = request.sessionId
    with store.transaction(write=type(request) is not SessionRequest) as db:
        if not db.execute("SELECT 1 FROM workflow_spaces WHERE id=?", (key,)).fetchone():
            raise HTTPException(410, "工作区不存在，请重新连接")
        if isinstance(request, (ConfigRequest, RunRequest)):
            if isinstance(request, ConfigRequest):
                template = _configuration(request)
                store.save_definition(db, key, template)
                priority, targets = request.inputs.优先级, {}
            else:
                template = store.definition(db, key, request.templateId)
                if request.roleId not in roster().roles:
                    raise HTTPException(404, "未找到发起角色")
                priority, targets = request.priority, request.targets
            active_run = None
            if isinstance(request, RunRequest) or request.run:
                latest = _run(template, request.roleId, priority, int(time() * 1000), targets=targets)
                store.insert_instance(db, key, latest)
                active_run = latest["id"]
            db.execute("UPDATE workflow_spaces SET active_config=?, active_run=? WHERE id=?",
                       (template["id"], active_run, key))
            if isinstance(request, ConfigRequest):
                return _workspace(db, key)
        elif isinstance(request, (DecisionRequest, ReceiptRequest)):
            instances = store.instances(db, key, request.runId)
            if not instances:
                raise HTTPException(404, "未找到该流程实例")
            instance = instances[0]
            if isinstance(request, DecisionRequest):
                template = store.definition(db, key, instance["templateId"])
                instance = _decide(instance, template, request)
            else:
                _receipt(instance, request)
            store.update_instance(db, key, instance, decision=isinstance(request, DecisionRequest))
        return {"runs": store.instances(db, key)}
