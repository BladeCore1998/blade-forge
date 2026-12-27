"""用稳定的角色 ID 解析各版本名册。只在读取时更新角色引用，保留用户填写的原文。"""

import json
import re
from functools import cache

from .resources import store


class Roster:
    def __init__(self, demo: dict):
        self.demo = demo
        self.roles = {role["id"]: role for role in demo["roles"]}
        self.names = {key: role["name"] for key, role in self.roles.items()}
        self.groups = demo["groups"]
        self.targets = {**self.groups, **self.names, "actor": "{{发起人}}"}
        self.templates = {item["id"]: item for item in demo["templates"]}


@cache
def roster() -> Roster:
    return Roster(store.backend_data("workflow_demo"))


_FIRST_NAMES = {"product": "林小满", "design": "陈屿", "lead": "周宁", "qa": "沈舟"}


def render_text(value: str, inputs: dict) -> str:
    return re.sub(r"\{\{(事项|优先级|发起人)\}\}", lambda match: inputs[match[1]], value).strip()


def read_snapshot(raw: str) -> tuple[dict, dict]:
    data = json.loads(raw)
    prior = data.pop("roleNames", _FIRST_NAMES)
    names = roster().names
    aliases = {old: names[key] for key, old in prior.items() if key in names and old != names[key]}
    actor = data["inputs"].get("发起人")
    if actor in aliases:
        data["inputs"]["发起人"] = aliases[actor]
    return data, aliases


def _nodes(template: dict):
    for step in template["steps"]:
        yield step
        if step["kind"] == "branch":
            yield from step["yes"]
            yield from step["no"]


def read_template(raw: str) -> dict:
    template, aliases = read_snapshot(raw)
    if aliases:
        for node in _nodes(template):
            if node.get("to") in aliases:
                node["to"] = aliases[node["to"]]
            if node.get("field") == "发起人" and node["value"] in aliases:
                node["value"] = aliases[node["value"]]
    return template


def restore_run(run: dict, aliases: dict, template: dict):
    nodes = {node["id"]: node for node in _nodes(template)}
    run["targets"] = {k: aliases.get(v, v) for k, v in run["targets"].items()}
    for event in run["events"]:
        node = nodes.get(event["id"])
        if not node:
            continue
        kind = node["kind"]
        if kind == "approval":
            # 转交后的实际审批人可能不同于原节点的审批人。
            event["detail"] = " ".join(aliases.get(s, s) for s in event["detail"].split(" "))
            event["title"] = render_text(node["title"], run["inputs"])
            if run["pending"] and run["pending"]["nodeId"] == node["id"]:
                run["pending"]["title"] = event["title"]
        elif kind == "branch" and node["field"] == "发起人":
            label = "满足条件" if event["side"] == "yes" else "其他情况"
            event["detail"] = f"发起人 {node['operator']} {node['value']} · {label}"
        elif "delivery" in event:
            delivery = event["delivery"]
            target = delivery["to"]
            if target in aliases:
                delivery["to"] = aliases[target]
                event["detail"] = event["detail"].replace(target, delivery["to"], 1)
            for field in ("title", "text"):
                if field in node and "{{发起人}}" in node[field]:
                    delivery[field] = render_text(node[field], run["inputs"])
