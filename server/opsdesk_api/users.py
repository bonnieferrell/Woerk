"""User storage and password handling."""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from typing import Any

from werkzeug.security import check_password_hash, generate_password_hash

from .db import transaction, utc_now
from .errors import ConflictError

# Compared against when the email is unknown, so a failed login takes the same
# time whether or not the account exists (no user enumeration by timing).
_DUMMY_HASH = generate_password_hash("not-a-real-password")


@dataclass(frozen=True)
class User:
    id: int
    email: str
    name: str
    role: str
    created_at: str
    password_changed_at: str | None = None

    def to_json(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "createdAt": self.created_at,
        }


def _row_to_user(row: sqlite3.Row) -> User:
    return User(
        id=row["id"],
        email=row["email"],
        name=row["name"],
        role=row["role"],
        created_at=row["created_at"],
        password_changed_at=row["password_changed_at"],
    )


def create_user(
    conn: sqlite3.Connection, *, email: str, name: str, password: str, role: str
) -> User:
    password_hash = generate_password_hash(password)  # scrypt with a random salt
    try:
        with transaction(conn):
            cursor = conn.execute(
                "INSERT INTO users (email, name, password_hash, role, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (email, name, password_hash, role, utc_now()),
            )
    except sqlite3.IntegrityError:
        raise ConflictError(
            "A user with that email already exists.",
            details=[{"field": "email", "message": "already registered"}],
        ) from None
    user = get_user(conn, int(cursor.lastrowid or 0))
    if user is None:  # pragma: no cover - the row was inserted in the same transaction
        raise RuntimeError("Created user could not be read back.")
    return user


def get_user(conn: sqlite3.Connection, user_id: int) -> User | None:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return _row_to_user(row) if row else None


def list_users(conn: sqlite3.Connection) -> list[User]:
    rows = conn.execute("SELECT * FROM users ORDER BY name COLLATE NOCASE, id").fetchall()
    return [_row_to_user(row) for row in rows]


def authenticate(conn: sqlite3.Connection, email: str, password: str) -> User | None:
    """The user if email and password match, otherwise None (in constant-ish time)."""
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email.strip(),)).fetchone()
    if row is None:
        check_password_hash(_DUMMY_HASH, password)
        return None
    if not check_password_hash(row["password_hash"], password):
        return None
    return _row_to_user(row)


def change_password(
    conn: sqlite3.Connection, user_id: int, current_password: str, new_password: str
) -> bool:
    """Set a new password if the current one is right. Returns False if it is not."""
    row = conn.execute("SELECT password_hash FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None or not check_password_hash(row["password_hash"], current_password):
        return False
    with transaction(conn):
        conn.execute(
            "UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?",
            (generate_password_hash(new_password), utc_now(), user_id),
        )
    return True
