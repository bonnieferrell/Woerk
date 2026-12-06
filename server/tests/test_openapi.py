"""Keeps server/openapi.yaml honest: every route documented, nothing stale, refs valid."""

import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from flask import Flask

SPEC_PATH = Path(__file__).resolve().parent.parent / "openapi.yaml"
HTTP_METHODS = {"get", "post", "put", "patch", "delete"}


@pytest.fixture(scope="module")
def spec() -> dict[str, Any]:
    loaded: dict[str, Any] = yaml.safe_load(SPEC_PATH.read_text(encoding="utf-8"))
    return loaded


def app_operations(app: Flask) -> set[tuple[str, str]]:
    operations = set()
    for rule in app.url_map.iter_rules():
        if rule.endpoint == "static" or rule.rule.startswith("/api/_test"):
            continue
        # Flask's <int:user_id> / <ticket_id> become OpenAPI's {user_id} / {ticket_id}.
        path = re.sub(r"<(?:[a-z]+:)?([a-z_]+)>", r"{\1}", rule.rule)
        for method in rule.methods or ():
            if method.lower() in HTTP_METHODS:
                operations.add((path, method.lower()))
    return operations


def spec_operations(spec: dict[str, Any]) -> set[tuple[str, str]]:
    return {
        (path, method)
        for path, item in spec["paths"].items()
        for method in item
        if method in HTTP_METHODS
    }


def test_every_route_is_documented_and_nothing_stale(app: Flask, spec: dict[str, Any]) -> None:
    in_app, in_spec = app_operations(app), spec_operations(spec)
    assert in_app - in_spec == set(), "routes missing from openapi.yaml"
    assert in_spec - in_app == set(), "documented operations that do not exist"


def test_every_operation_has_a_summary_and_responses(spec: dict[str, Any]) -> None:
    for path, method in spec_operations(spec):
        operation = spec["paths"][path][method]
        assert operation.get("summary"), (path, method)
        assert operation.get("responses"), (path, method)


def test_protected_operations_document_401(spec: dict[str, Any]) -> None:
    for path, method in spec_operations(spec):
        operation = spec["paths"][path][method]
        is_public = operation.get("security") == []
        if not is_public:
            assert "401" in operation["responses"], (path, method)


def test_every_reference_resolves(spec: dict[str, Any]) -> None:
    def walk(node: Any) -> list[str]:
        if isinstance(node, dict):
            refs = [node["$ref"]] if "$ref" in node else []
            return refs + [r for value in node.values() for r in walk(value)]
        if isinstance(node, list):
            return [r for value in node for r in walk(value)]
        return []

    for ref in walk(spec):
        assert ref.startswith("#/"), ref
        target: Any = spec
        for part in ref[2:].split("/"):
            assert part in target, f"unresolved {ref}"
            target = target[part]


def test_enums_match_the_server(spec: dict[str, Any]) -> None:
    from opsdesk_api.validation import ORDER_STATUSES, PRIORITIES, TICKET_STATUSES

    schemas = spec["components"]["schemas"]
    assert tuple(schemas["TicketStatus"]["enum"]) == TICKET_STATUSES
    assert tuple(schemas["OrderStatus"]["enum"]) == ORDER_STATUSES
    assert tuple(schemas["Priority"]["enum"]) == PRIORITIES
