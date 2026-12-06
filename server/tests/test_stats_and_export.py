import csv
import io
from typing import Any

from flask.testing import FlaskClient

from opsdesk_api.export import safe_cell


def post(client: FlaskClient, headers: dict[str, str], path: str, body: dict[str, Any]) -> Any:
    response = client.post(path, json=body, headers=headers)
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def test_stats_on_an_empty_database(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    stats = client.get("/api/stats", headers=agent_headers).get_json()
    assert stats["tickets"]["total"] == 0
    assert stats["tickets"]["byStatus"] == {
        "open": 0,
        "in_progress": 0,
        "waiting": 0,
        "resolved": 0,
        "closed": 0,
    }
    assert stats["orders"] == {
        "total": 0,
        "byStatus": {"pending": 0, "processing": 0, "shipped": 0, "delivered": 0, "cancelled": 0},
        "revenue": 0,
    }
    assert stats["recentTickets"] == []


def test_stats_count_and_sum_correctly(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    item = {"sku": "S", "name": "N", "quantity": 2, "price": 10.25}
    for status in ("pending", "shipped", "cancelled"):
        post(
            client,
            agent_headers,
            "/api/orders",
            {
                "customerName": "C",
                "customerEmail": "c@example.com",
                "status": status,
                "items": [item],
            },
        )
    tickets = [
        {"priority": "urgent", "status": "open"},
        {"priority": "urgent", "status": "closed", "assignee": "Ana"},
        {"priority": "low", "status": "waiting", "assignee": "Ben"},
    ]
    for t in tickets:
        post(client, agent_headers, "/api/tickets", {"subject": "s", "description": "d", **t})

    stats = client.get("/api/stats", headers=agent_headers).get_json()
    assert stats["tickets"]["total"] == 3
    assert stats["tickets"]["byPriority"]["urgent"] == 2
    assert stats["tickets"]["urgentOpen"] == 1
    assert stats["tickets"]["unassignedOpen"] == 1
    assert stats["orders"]["total"] == 3
    assert stats["orders"]["revenue"] == 41.0  # cancelled order excluded
    assert [t["id"] for t in stats["recentTickets"]] == ["TCK-2002", "TCK-2001", "TCK-2000"]


def test_stats_require_authentication(client: FlaskClient) -> None:
    assert client.get("/api/stats").status_code == 401


def test_csv_export_respects_filters(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    post(
        client,
        agent_headers,
        "/api/tickets",
        {"subject": "Keep", "description": "d", "priority": "high"},
    )
    post(
        client,
        agent_headers,
        "/api/tickets",
        {"subject": "Skip", "description": "d", "priority": "low"},
    )

    response = client.get("/api/tickets/export.csv?priority=high", headers=agent_headers)
    assert response.status_code == 200
    assert response.mimetype == "text/csv"
    assert 'filename="tickets.csv"' in response.headers["Content-Disposition"]
    rows = list(csv.reader(io.StringIO(response.get_data(as_text=True))))
    assert rows[0][:4] == ["ID", "Subject", "Status", "Priority"]
    assert [r[1] for r in rows[1:]] == ["Keep"]


def test_csv_export_neutralises_formulas(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    post(
        client,
        agent_headers,
        "/api/tickets",
        {
            "subject": '=HYPERLINK("http://evil.example","click")',
            "description": "+1",
        },
    )
    text = client.get("/api/tickets/export.csv", headers=agent_headers).get_data(as_text=True)
    row = list(csv.reader(io.StringIO(text)))[1]
    assert row[1].startswith("'=")
    assert row[-1] == "'+1"


def test_safe_cell() -> None:
    assert safe_cell(None) == ""
    assert safe_cell("plain") == "plain"
    assert safe_cell("@SUM(A1)") == "'@SUM(A1)"
    assert safe_cell(-5) == "'-5"


def test_list_endpoint_still_caps_page_size(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    assert client.get("/api/tickets?pageSize=101", headers=agent_headers).status_code == 400
    assert (
        client.get("/api/tickets/export.csv?pageSize=5000", headers=agent_headers).status_code
        == 400
    )
