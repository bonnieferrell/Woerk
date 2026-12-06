from typing import Any

import pytest
from flask import Flask
from flask.testing import FlaskClient

from tests.helpers import auth, make_user, token_for

TICKET: dict[str, Any] = {"subject": "Parcel lost", "description": "Never arrived"}


def create(client: FlaskClient, headers: dict[str, str], **overrides: Any) -> dict[str, Any]:
    response = client.post("/api/tickets", json={**TICKET, **overrides}, headers=headers)
    assert response.status_code == 201, response.get_json()
    ticket: dict[str, Any] = response.get_json()["ticket"]
    return ticket


def ids(client: FlaskClient, headers: dict[str, str], query: str) -> list[str]:
    body = client.get(f"/api/tickets?{query}", headers=headers).get_json()
    return [t["id"] for t in body["items"]]


def test_every_endpoint_requires_authentication(client: FlaskClient) -> None:
    for method, path in [
        ("get", "/api/tickets"),
        ("post", "/api/tickets"),
        ("get", "/api/tickets/TCK-2000"),
        ("patch", "/api/tickets/TCK-2000"),
        ("delete", "/api/tickets/TCK-2000"),
        ("post", "/api/tickets/bulk-status"),
        ("get", "/api/tickets/TCK-2000/comments"),
        ("post", "/api/tickets/TCK-2000/comments"),
        ("get", "/api/tickets/TCK-2000/events"),
    ]:
        assert getattr(client, method)(path).status_code == 401, (method, path)


class TestCreate:
    def test_creates_with_defaults_and_location(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        response = client.post("/api/tickets", json=TICKET, headers=agent_headers)
        assert response.status_code == 201
        ticket = response.get_json()["ticket"]
        assert response.headers["Location"] == f"/api/tickets/{ticket['id']}"
        assert ticket["id"] == "TCK-2000"
        assert (ticket["status"], ticket["priority"], ticket["assignee"]) == (
            "open",
            "medium",
            None,
        )
        assert ticket["createdAt"] == ticket["updatedAt"]
        assert ticket["createdAt"].endswith("Z")

    def test_links_an_existing_order(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        order = client.post(
            "/api/orders",
            json={
                "customerName": "A",
                "customerEmail": "a@example.com",
                "items": [{"sku": "S", "name": "N", "quantity": 1, "price": 1}],
            },
            headers=agent_headers,
        ).get_json()["order"]
        ticket = create(client, agent_headers, linkedOrderId=order["id"])
        assert ticket["linkedOrderId"] == order["id"]

    def test_rejects_unknown_linked_order(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        response = client.post(
            "/api/tickets", json={**TICKET, "linkedOrderId": "ORD-404"}, headers=agent_headers
        )
        assert response.status_code == 400
        assert response.get_json()["error"]["details"][0]["field"] == "linkedOrderId"

    def test_ids_are_sequential_and_never_reused(
        self, client: FlaskClient, agent_headers: dict[str, str], admin_headers: dict[str, str]
    ) -> None:
        first = create(client, agent_headers)
        client.delete(f"/api/tickets/{first['id']}", headers=admin_headers)
        assert create(client, agent_headers)["id"] == "TCK-2001"


class TestList:
    @pytest.fixture
    def seeded(self, client: FlaskClient, agent_headers: dict[str, str]) -> dict[str, str]:
        create(client, agent_headers, subject="Refund 50% wrong", priority="low", assignee="Ana")
        create(client, agent_headers, subject="Broken screen", priority="urgent", status="waiting")
        create(client, agent_headers, subject="Late delivery", priority="high", assignee="Ben")
        create(client, agent_headers, subject="address change", priority="medium", status="closed")
        return agent_headers

    def test_default_sort_is_most_recently_updated(
        self, client: FlaskClient, seeded: dict[str, str]
    ) -> None:
        assert ids(client, seeded, "") == ["TCK-2003", "TCK-2002", "TCK-2001", "TCK-2000"]

    def test_filters_combine(self, client: FlaskClient, seeded: dict[str, str]) -> None:
        assert ids(client, seeded, "status=open&priority=high,low") == ["TCK-2002", "TCK-2000"]
        assert ids(client, seeded, "status=waiting&status=closed") == ["TCK-2003", "TCK-2001"]

    def test_assignee_filter_and_unassigned(
        self, client: FlaskClient, seeded: dict[str, str]
    ) -> None:
        assert ids(client, seeded, "assignee=ana") == ["TCK-2000"]
        assert ids(client, seeded, "assignee=") == ["TCK-2003", "TCK-2001"]

    def test_search_covers_subject_id_and_assignee_and_escapes_wildcards(
        self, client: FlaskClient, seeded: dict[str, str]
    ) -> None:
        assert ids(client, seeded, "q=SCREEN") == ["TCK-2001"]
        assert ids(client, seeded, "q=TCK-2002") == ["TCK-2002"]
        assert ids(client, seeded, "q=ben") == ["TCK-2002"]
        assert ids(client, seeded, "q=50%25") == ["TCK-2000"]
        assert ids(client, seeded, "q=%25") == ["TCK-2000"]

    def test_sorts_by_meaning_not_alphabet(
        self, client: FlaskClient, seeded: dict[str, str]
    ) -> None:
        assert ids(client, seeded, "sort=-priority") == [
            "TCK-2001",
            "TCK-2002",
            "TCK-2003",
            "TCK-2000",
        ]
        assert ids(client, seeded, "sort=status") == [
            "TCK-2000",
            "TCK-2002",
            "TCK-2001",
            "TCK-2003",
        ]
        assert ids(client, seeded, "sort=subject") == [
            "TCK-2003",
            "TCK-2001",
            "TCK-2002",
            "TCK-2000",
        ]
        assert ids(client, seeded, "sort=id") == ["TCK-2000", "TCK-2001", "TCK-2002", "TCK-2003"]

    def test_paginates_with_metadata(self, client: FlaskClient, seeded: dict[str, str]) -> None:
        body = client.get("/api/tickets?pageSize=3&page=2&sort=id", headers=seeded).get_json()
        assert [t["id"] for t in body["items"]] == ["TCK-2003"]
        assert (body["page"], body["pageSize"], body["total"], body["pageCount"]) == (2, 3, 4, 2)

    def test_rejects_bad_query_values(self, client: FlaskClient, seeded: dict[str, str]) -> None:
        for query in ["status=nope", "sort=password", "page=0", "pageSize=101", "extra=1"]:
            assert client.get(f"/api/tickets?{query}", headers=seeded).status_code == 400, query


class TestUpdate:
    def test_partial_update_changes_only_given_fields(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers, assignee="Ana")
        response = client.patch(
            f"/api/tickets/{ticket['id']}", json={"priority": "urgent"}, headers=agent_headers
        )
        updated = response.get_json()["ticket"]
        assert updated["priority"] == "urgent"
        assert updated["assignee"] == "Ana"
        assert updated["updatedAt"] >= ticket["updatedAt"]

    def test_can_unassign(self, client: FlaskClient, agent_headers: dict[str, str]) -> None:
        ticket = create(client, agent_headers, assignee="Ana")
        response = client.patch(
            f"/api/tickets/{ticket['id']}", json={"assignee": None}, headers=agent_headers
        )
        assert response.get_json()["ticket"]["assignee"] is None

    def test_unchanged_values_do_not_touch_the_ticket(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        same = client.patch(
            f"/api/tickets/{ticket['id']}", json={"status": "open"}, headers=agent_headers
        ).get_json()["ticket"]
        assert same["updatedAt"] == ticket["updatedAt"]
        events = client.get(f"/api/tickets/{ticket['id']}/events", headers=agent_headers)
        assert [e["kind"] for e in events.get_json()["events"]] == ["created"]

    def test_errors(self, client: FlaskClient, agent_headers: dict[str, str]) -> None:
        ticket = create(client, agent_headers)
        path = f"/api/tickets/{ticket['id']}"
        assert client.patch(path, json={}, headers=agent_headers).status_code == 400
        assert client.patch(path, json={"status": None}, headers=agent_headers).status_code == 400
        assert client.patch(path, json={"id": "X"}, headers=agent_headers).status_code == 400
        missing = client.patch(
            "/api/tickets/TCK-404", json={"status": "closed"}, headers=agent_headers
        )
        assert missing.status_code == 404


class TestBulkStatus:
    def test_updates_every_ticket_in_request_order(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        a, b = create(client, agent_headers), create(client, agent_headers)
        response = client.post(
            "/api/tickets/bulk-status",
            json={"ids": [b["id"], a["id"], b["id"]], "status": "closed"},
            headers=agent_headers,
        )
        assert response.status_code == 200
        tickets = response.get_json()["tickets"]
        assert [t["id"] for t in tickets] == [b["id"], a["id"]]
        assert {t["status"] for t in tickets} == {"closed"}

    def test_all_or_nothing_when_an_id_is_unknown(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        a = create(client, agent_headers)
        response = client.post(
            "/api/tickets/bulk-status",
            json={"ids": [a["id"], "TCK-404"], "status": "closed"},
            headers=agent_headers,
        )
        assert response.status_code == 404
        assert "TCK-404" in response.get_json()["error"]["message"]
        assert (
            client.get(f"/api/tickets/{a['id']}", headers=agent_headers).get_json()["ticket"][
                "status"
            ]
            == "open"
        )


class TestDelete:
    def test_only_admins_can_delete(
        self, client: FlaskClient, agent_headers: dict[str, str], admin_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        path = f"/api/tickets/{ticket['id']}"
        assert client.delete(path, headers=agent_headers).status_code == 403
        assert client.delete(path, headers=admin_headers).status_code == 204
        assert client.get(path, headers=agent_headers).status_code == 404
        assert client.delete(path, headers=admin_headers).status_code == 404


class TestCommentsAndHistory:
    def test_comments_are_attributed_and_ordered(
        self, app: Flask, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        path = f"/api/tickets/{ticket['id']}/comments"
        make_user(app, "ben@example.com")
        ben = auth(token_for(client, "ben@example.com"))

        first = client.post(path, json={"body": "  Called the courier. "}, headers=agent_headers)
        assert first.status_code == 201
        assert first.get_json()["comment"]["body"] == "Called the courier."
        client.post(path, json={"body": "Refund issued"}, headers=ben)

        comments = client.get(path, headers=agent_headers).get_json()["comments"]
        assert [(c["author"]["name"], c["body"]) for c in comments] == [
            ("Agent", "Called the courier."),
            ("Ben", "Refund issued"),
        ]

    def test_commenting_bumps_updated_at(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        client.post(
            f"/api/tickets/{ticket['id']}/comments", json={"body": "x"}, headers=agent_headers
        )
        after = client.get(f"/api/tickets/{ticket['id']}", headers=agent_headers).get_json()
        assert after["ticket"]["updatedAt"] >= ticket["updatedAt"]

    def test_comment_validation_and_missing_ticket(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        blank = client.post(
            f"/api/tickets/{ticket['id']}/comments", json={"body": " "}, headers=agent_headers
        )
        assert blank.status_code == 400
        missing = client.post(
            "/api/tickets/TCK-404/comments", json={"body": "x"}, headers=agent_headers
        )
        assert missing.status_code == 404
        assert client.get("/api/tickets/TCK-404/events", headers=agent_headers).status_code == 404

    def test_history_records_who_changed_what(
        self, client: FlaskClient, agent_headers: dict[str, str]
    ) -> None:
        ticket = create(client, agent_headers)
        path = f"/api/tickets/{ticket['id']}"
        client.patch(path, json={"status": "in_progress", "assignee": "Ana"}, headers=agent_headers)
        client.post(
            "/api/tickets/bulk-status",
            json={"ids": [ticket["id"]], "status": "resolved"},
            headers=agent_headers,
        )
        client.post(f"{path}/comments", json={"body": "done"}, headers=agent_headers)

        events = client.get(f"{path}/events", headers=agent_headers).get_json()["events"]
        summary = [(e["kind"], e["from"], e["to"]) for e in events]
        assert summary[0] == ("created", None, "open")
        assert set(summary[1:3]) == {
            ("status_changed", "open", "in_progress"),
            ("assignee_changed", None, "Ana"),
        }
        assert summary[3:] == [
            ("status_changed", "in_progress", "resolved"),
            ("commented", None, None),
        ]
        assert {e["actor"]["name"] for e in events} == {"Agent"}
