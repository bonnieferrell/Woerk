"""Order endpoints. All require a signed-in user."""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask.typing import ResponseReturnValue

from ..auth import json_body, login_required
from ..db import get_db
from ..orders import create_order, get_order, list_orders, update_order_status
from ..validation import OrderCreate, OrderQuery, OrderStatusUpdate, parse, parse_query

bp = Blueprint("orders", __name__, url_prefix="/api/orders")


@bp.get("")
@login_required
def index() -> ResponseReturnValue:
    query = parse_query(OrderQuery, request.args, ("status",))
    return jsonify(list_orders(get_db(), query).to_json())


@bp.get("/<order_id>")
@login_required
def show(order_id: str) -> ResponseReturnValue:
    return jsonify(order=get_order(get_db(), order_id))


@bp.post("")
@login_required
def create() -> ResponseReturnValue:
    order = create_order(get_db(), parse(OrderCreate, json_body()))
    return jsonify(order=order), 201, {"Location": f"/api/orders/{order['id']}"}


@bp.patch("/<order_id>")
@login_required
def update(order_id: str) -> ResponseReturnValue:
    body = parse(OrderStatusUpdate, json_body())
    return jsonify(order=update_order_status(get_db(), order_id, body.status))
