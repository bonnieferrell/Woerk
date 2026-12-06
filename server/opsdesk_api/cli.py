"""Administrative commands: flask --app opsdesk_api <command>."""

from __future__ import annotations

import click
from flask import Flask
from flask.cli import with_appcontext

from .db import get_db
from .errors import ApiError
from .validation import UserCreate, parse


@click.command("create-user")
@click.option("--email", required=True)
@click.option("--name", required=True)
@click.option("--role", type=click.Choice(["agent", "admin"]), default="agent", show_default=True)
@click.password_option(help="At least 10 characters. Prompted for if omitted.")
@with_appcontext
def create_user_command(email: str, name: str, role: str, password: str) -> None:
    """Create a user who can sign in."""
    from .users import create_user

    try:
        body = parse(UserCreate, {"email": email, "name": name, "password": password, "role": role})
        user = create_user(
            get_db(), email=body.email, name=body.name, password=body.password, role=body.role
        )
    except ApiError as error:
        raise click.ClickException(error.message) from None
    click.echo(f"Created {user.role} {user.email} (id {user.id}).")


def init_app(app: Flask) -> None:
    from .seed import seed_command

    app.cli.add_command(create_user_command)
    app.cli.add_command(seed_command)
