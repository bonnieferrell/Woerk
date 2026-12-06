"""Ticket endpoints, including comments and history. All require a signed-in user."""

from __future__ import annotations

from flask import Blueprint, Response, jsonify, request
from flask.typing import ResponseReturnValue

from ..auth import current_user, json_body, login_required, role_required
from ..db import get_db
from ..export import tickets_csv
from ..tickets import (
    add_comment,
    bulk_update_status,
    create_ticket,
    delete_ticket,
    get_ticket,
    list_comments,
    list_events,
    list_tickets,
    update_ticket,
)
from ..validation import (
    BulkStatusUpdate,
    CommentCreate,
    TicketCreate,
    TicketQuery,
    TicketUpdate,
    parse,
    parse_query,
)

bp = Blueprint("tickets", __name__, url_prefix="/api/tickets")


@bp.get("")
@login_required
def index() -> ResponseReturnValue:
    query = parse_query(TicketQuery, request.args, ("status", "priority"))
    return jsonify(list_tickets(get_db(), query).to_json())


@bp.get("/export.csv")
@login_required
def export_csv() -> ResponseReturnValue:
    """The filtered ticket list (same query parameters as the index) as CSV."""
    query = parse_query(TicketQuery, request.args, ("status", "priority"))
    return Response(
        tickets_csv(get_db(), query),
        mimetype="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tickets.csv"'},
    )


@bp.post("")
@login_required
def create() -> ResponseReturnValue:
    ticket = create_ticket(get_db(), parse(TicketCreate, json_body()), current_user().id)
    return jsonify(ticket=ticket), 201, {"Location": f"/api/tickets/{ticket['id']}"}


@bp.get("/<ticket_id>")
@login_required
def show(ticket_id: str) -> ResponseReturnValue:
    return jsonify(ticket=get_ticket(get_db(), ticket_id))


@bp.patch("/<ticket_id>")
@login_required
def update(ticket_id: str) -> ResponseReturnValue:
    body = parse(TicketUpdate, json_body())
    return jsonify(ticket=update_ticket(get_db(), ticket_id, body, current_user().id))


@bp.delete("/<ticket_id>")
@role_required("admin")
def destroy(ticket_id: str) -> ResponseReturnValue:
    delete_ticket(get_db(), ticket_id)
    return "", 204


@bp.post("/bulk-status")
@login_required
def bulk_status() -> ResponseReturnValue:
    body = parse(BulkStatusUpdate, json_body())
    tickets = bulk_update_status(get_db(), body.ids, body.status, current_user().id)
    return jsonify(tickets=tickets)


@bp.get("/<ticket_id>/comments")
@login_required
def comments(ticket_id: str) -> ResponseReturnValue:
    return jsonify(comments=list_comments(get_db(), ticket_id))


@bp.post("/<ticket_id>/comments")
@login_required
def comment(ticket_id: str) -> ResponseReturnValue:
    body = parse(CommentCreate, json_body())
    return jsonify(comment=add_comment(get_db(), ticket_id, body.body, current_user().id)), 201


@bp.get("/<ticket_id>/events")
@login_required
def events(ticket_id: str) -> ResponseReturnValue:
    return jsonify(events=list_events(get_db(), ticket_id))
