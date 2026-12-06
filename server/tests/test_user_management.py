from flask import Flask
from flask.testing import FlaskClient

from tests.helpers import auth, make_user, token_for


def user_id(client: FlaskClient, headers: dict[str, str], email: str) -> int:
    users = client.get("/api/users", headers=headers).get_json()["users"]
    return next(u["id"] for u in users if u["email"] == email)


def test_admin_can_rename_and_promote(
    app: Flask, client: FlaskClient, admin_headers: dict[str, str]
) -> None:
    make_user(app, "ben@example.com")
    ben = user_id(client, admin_headers, "ben@example.com")
    response = client.patch(
        f"/api/users/{ben}", json={"name": "Ben Okafor", "role": "admin"}, headers=admin_headers
    )
    assert response.status_code == 200
    updated = response.get_json()["user"]
    assert (updated["name"], updated["role"]) == ("Ben Okafor", "admin")


def test_role_change_takes_effect_on_existing_sessions(
    app: Flask, client: FlaskClient, admin_headers: dict[str, str]
) -> None:
    make_user(app, "ben@example.com")
    ben_headers = auth(token_for(client, "ben@example.com"))
    ben = user_id(client, admin_headers, "ben@example.com")
    new_user = {"email": "c@example.com", "name": "C", "password": "long-enough-pw"}
    assert client.post("/api/users", json=new_user, headers=ben_headers).status_code == 403
    client.patch(f"/api/users/{ben}", json={"role": "admin"}, headers=admin_headers)
    assert client.post("/api/users", json=new_user, headers=ben_headers).status_code == 201


def test_the_last_admin_cannot_be_demoted_or_removed(
    app: Flask, client: FlaskClient, admin_headers: dict[str, str]
) -> None:
    admin = user_id(client, admin_headers, "admin@example.com")
    demote = client.patch(f"/api/users/{admin}", json={"role": "agent"}, headers=admin_headers)
    assert demote.status_code == 409
    assert "at least one admin" in demote.get_json()["error"]["message"]

    make_user(app, "second@example.com", "admin")
    second_headers = auth(token_for(client, "second@example.com"))
    second = user_id(client, admin_headers, "second@example.com")
    # With two admins one may go, but then the remaining one is protected again.
    assert client.delete(f"/api/users/{second}", headers=admin_headers).status_code == 204
    assert client.get("/api/auth/me", headers=second_headers).status_code == 401
    again = client.patch(f"/api/users/{admin}", json={"role": "agent"}, headers=admin_headers)
    assert again.status_code == 409


def test_admins_cannot_remove_themselves(
    client: FlaskClient, admin_headers: dict[str, str]
) -> None:
    admin = user_id(client, admin_headers, "admin@example.com")
    response = client.delete(f"/api/users/{admin}", headers=admin_headers)
    assert response.status_code == 409
    assert "your own account" in response.get_json()["error"]["message"]


def test_removed_users_comments_remain_without_an_author(
    app: Flask, client: FlaskClient, admin_headers: dict[str, str]
) -> None:
    make_user(app, "ben@example.com")
    ben_headers = auth(token_for(client, "ben@example.com"))
    ticket = client.post(
        "/api/tickets", json={"subject": "s", "description": "d"}, headers=ben_headers
    ).get_json()["ticket"]
    client.post(f"/api/tickets/{ticket['id']}/comments", json={"body": "hi"}, headers=ben_headers)

    ben = user_id(client, admin_headers, "ben@example.com")
    assert client.delete(f"/api/users/{ben}", headers=admin_headers).status_code == 204

    comments = client.get(f"/api/tickets/{ticket['id']}/comments", headers=admin_headers)
    comment = comments.get_json()["comments"][0]
    assert (comment["body"], comment["author"]) == ("hi", None)


def test_agents_cannot_manage_users_and_bad_input_is_rejected(
    app: Flask,
    client: FlaskClient,
    agent_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    admin = user_id(client, admin_headers, "admin@example.com")
    assert (
        client.patch(f"/api/users/{admin}", json={"name": "X"}, headers=agent_headers).status_code
        == 403
    )
    assert client.delete(f"/api/users/{admin}", headers=agent_headers).status_code == 403
    assert client.patch(f"/api/users/{admin}", json={}, headers=admin_headers).status_code == 400
    assert (
        client.patch(
            f"/api/users/{admin}", json={"role": "root"}, headers=admin_headers
        ).status_code
        == 400
    )
    assert (
        client.patch("/api/users/999", json={"name": "X"}, headers=admin_headers).status_code == 404
    )
    assert client.delete("/api/users/999", headers=admin_headers).status_code == 404
