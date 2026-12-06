from typing import Any

import pytest
from werkzeug.datastructures import MultiDict

from opsdesk_api.errors import InvalidRequestError
from opsdesk_api.validation import (
    BulkStatusUpdate,
    CommentCreate,
    OrderCreate,
    TicketCreate,
    TicketQuery,
    TicketUpdate,
    UserCreate,
    parse,
    parse_query,
)

VALID_ORDER: dict[str, Any] = {
    "customerName": "Amara Otieno",
    "customerEmail": "amara@example.com",
    "items": [{"sku": "SKU-1", "name": "Mouse", "quantity": 2, "price": 18.5}],
}


def field_errors(model: type[Any], data: Any) -> list[str | None]:
    with pytest.raises(InvalidRequestError) as info:
        parse(model, data)
    return [d["field"] for d in info.value.details]


class TestTicketCreate:
    def test_accepts_camel_case_and_applies_defaults(self) -> None:
        ticket = parse(
            TicketCreate,
            {"subject": "  Lost parcel ", "description": "Never came", "linkedOrderId": "ORD-1"},
        )
        assert ticket.subject == "Lost parcel"
        assert ticket.status == "open"
        assert ticket.priority == "medium"
        assert ticket.linked_order_id == "ORD-1"

    def test_blank_assignee_and_order_become_null(self) -> None:
        ticket = parse(
            TicketCreate,
            {"subject": "s", "description": "d", "assignee": "  ", "linkedOrderId": ""},
        )
        assert ticket.assignee is None
        assert ticket.linked_order_id is None

    def test_requires_subject_and_description(self) -> None:
        assert set(field_errors(TicketCreate, {"subject": " ", "description": ""})) == {
            "subject",
            "description",
        }

    def test_enforces_length_limits(self) -> None:
        assert field_errors(TicketCreate, {"subject": "x" * 201, "description": "d"}) == ["subject"]

    def test_rejects_unknown_enum_values_and_fields(self) -> None:
        assert field_errors(
            TicketCreate, {"subject": "s", "description": "d", "priority": "critical"}
        ) == ["priority"]
        assert field_errors(TicketCreate, {"subject": "s", "description": "d", "id": "X"}) == ["id"]

    def test_message_names_the_first_bad_field(self) -> None:
        with pytest.raises(InvalidRequestError, match="^subject: "):
            parse(TicketCreate, {"subject": "", "description": "d"})

    def test_rejects_non_object_bodies(self) -> None:
        with pytest.raises(InvalidRequestError, match="JSON object"):
            parse(TicketCreate, None)
        with pytest.raises(InvalidRequestError):
            parse(TicketCreate, ["not", "an", "object"])


class TestTicketUpdate:
    def test_requires_at_least_one_field(self) -> None:
        with pytest.raises(InvalidRequestError, match="at least one field"):
            parse(TicketUpdate, {})

    def test_assignee_can_be_cleared_but_status_cannot_be_null(self) -> None:
        update = parse(TicketUpdate, {"assignee": None})
        assert "assignee" in update.model_fields_set
        assert update.assignee is None
        with pytest.raises(InvalidRequestError, match="status cannot be null"):
            parse(TicketUpdate, {"status": None})


class TestOrderCreate:
    def test_accepts_a_valid_order(self) -> None:
        order = parse(OrderCreate, VALID_ORDER)
        assert order.status == "pending"
        assert order.items[0].price == 18.5

    @pytest.mark.parametrize("quantity", [0, 1000, 1.5, "2", True])
    def test_rejects_bad_quantities(self, quantity: object) -> None:
        bad = {**VALID_ORDER, "items": [{**VALID_ORDER["items"][0], "quantity": quantity}]}
        assert field_errors(OrderCreate, bad) == ["items.0.quantity"]

    @pytest.mark.parametrize("price", [-1, 1_000_001, float("nan"), float("inf")])
    def test_rejects_bad_prices(self, price: float) -> None:
        bad = {**VALID_ORDER, "items": [{**VALID_ORDER["items"][0], "price": price}]}
        assert field_errors(OrderCreate, bad) == ["items.0.price"]

    @pytest.mark.parametrize("email", ["user@localhost", "a b@example.com", "a@b@c.com", ""])
    def test_rejects_bad_emails(self, email: str) -> None:
        assert field_errors(OrderCreate, {**VALID_ORDER, "customerEmail": email}) == [
            "customerEmail"
        ]

    def test_requires_at_least_one_item(self) -> None:
        assert field_errors(OrderCreate, {**VALID_ORDER, "items": []}) == ["items"]


def test_bulk_update_limits_the_number_of_ids() -> None:
    assert field_errors(BulkStatusUpdate, {"ids": [], "status": "closed"}) == ["ids"]
    assert field_errors(BulkStatusUpdate, {"ids": ["T"] * 501, "status": "closed"}) == ["ids"]


def test_comment_body_is_required() -> None:
    assert field_errors(CommentCreate, {"body": "   "}) == ["body"]


def test_user_passwords_need_ten_characters() -> None:
    assert field_errors(
        UserCreate, {"email": "a@example.com", "name": "A", "password": "short"}
    ) == ["password"]


class TestTicketQuery:
    def test_defaults(self) -> None:
        query = parse_query(TicketQuery, MultiDict(), ("status", "priority"))
        assert (query.page, query.page_size, query.sort) == (1, 25, "-updatedAt")

    def test_list_fields_accept_repeats_and_commas(self) -> None:
        args = MultiDict([("status", "open,waiting"), ("status", "closed"), ("pageSize", "10")])
        query = parse_query(TicketQuery, args, ("status", "priority"))
        assert query.status == ["open", "waiting", "closed"]
        assert query.page_size == 10

    def test_rejects_unknown_sort_and_oversized_pages(self) -> None:
        with pytest.raises(InvalidRequestError):
            parse_query(TicketQuery, MultiDict([("sort", "password")]))
        with pytest.raises(InvalidRequestError):
            parse_query(TicketQuery, MultiDict([("pageSize", "1000")]))
