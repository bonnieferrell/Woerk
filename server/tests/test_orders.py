from typing import Any

from flask.testing import FlaskClient

ORDER: dict[str, Any] = {
    "customerName": "Ada Test",
    "customerEmail": "ada@example.com",
    "items": [
        {"sku": "SKU-1", "name": "Cable", "quantity": 3, "price": 29.99},
        {"sku": "SKU-2", "name": "Adapter", "quantity": 1, "price": 0.1},
    ],
}


def create(client: FlaskClient, headers: dict[str, str], **overrides: Any) -> dict[str, Any]:
    response = client.post("/api/orders", json={**ORDER, **overrides}, headers=headers)
    assert response.status_code == 201, response.get_json()
    order: dict[str, Any] = response.get_json()["order"]
    return order


def test_requires_authentication(client: FlaskClient) -> None:
    assert client.get("/api/orders").status_code == 401
    assert client.post("/api/orders", json=ORDER).status_code == 401


def test_create_computes_the_total_and_assigns_an_id(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    response = client.post("/api/orders", json=ORDER, headers=agent_headers)
    assert response.status_code == 201
    order = response.get_json()["order"]
    assert order["id"] == "ORD-1000"
    assert response.headers["Location"] == "/api/orders/ORD-1000"
    assert order["total"] == 90.07
    assert order["status"] == "pending"
    assert [item["sku"] for item in order["items"]] == ["SKU-1", "SKU-2"]


def test_client_supplied_total_is_rejected(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    response = client.post("/api/orders", json={**ORDER, "total": 1}, headers=agent_headers)
    assert response.status_code == 400


def test_invalid_order_is_rejected_and_nothing_is_stored(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    bad = {**ORDER, "items": [{"sku": "S", "name": "N", "quantity": 1.5, "price": 1}]}
    response = client.post("/api/orders", json=bad, headers=agent_headers)
    assert response.status_code == 400
    assert response.get_json()["error"]["details"][0]["field"] == "items.0.quantity"
    assert client.get("/api/orders", headers=agent_headers).get_json()["total"] == 0


def test_show_and_missing(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    order = create(client, agent_headers)
    shown = client.get(f"/api/orders/{order['id']}", headers=agent_headers).get_json()["order"]
    assert shown == order
    missing = client.get("/api/orders/ORD-404", headers=agent_headers)
    assert missing.status_code == 404


def test_update_status(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    order = create(client, agent_headers)
    response = client.patch(
        f"/api/orders/{order['id']}", json={"status": "shipped"}, headers=agent_headers
    )
    assert response.get_json()["order"]["status"] == "shipped"
    bad = client.patch(f"/api/orders/{order['id']}", json={"status": "open"}, headers=agent_headers)
    assert bad.status_code == 400
    missing = client.patch("/api/orders/ORD-404", json={"status": "shipped"}, headers=agent_headers)
    assert missing.status_code == 404


def test_list_filters_searches_and_paginates(
    client: FlaskClient, agent_headers: dict[str, str]
) -> None:
    for i in range(5):
        create(client, agent_headers, customerName=f"Customer {i}", status="pending")
    create(client, agent_headers, customerName="Zed 50% Off", status="shipped")

    page = client.get("/api/orders?pageSize=2&page=2", headers=agent_headers).get_json()
    assert (page["total"], page["pageCount"], len(page["items"])) == (6, 3, 2)

    shipped = client.get("/api/orders?status=shipped", headers=agent_headers).get_json()
    assert [o["customerName"] for o in shipped["items"]] == ["Zed 50% Off"]

    # '%' in a search is literal, not a wildcard.
    search = client.get("/api/orders?q=50%25", headers=agent_headers).get_json()
    assert search["total"] == 1
    by_id = client.get("/api/orders?q=ORD-1002", headers=agent_headers).get_json()
    assert [o["id"] for o in by_id["items"]] == ["ORD-1002"]


def test_newest_orders_come_first(client: FlaskClient, agent_headers: dict[str, str]) -> None:
    first = create(client, agent_headers)
    second = create(client, agent_headers)
    ids = [o["id"] for o in client.get("/api/orders", headers=agent_headers).get_json()["items"]]
    assert ids == [second["id"], first["id"]]
