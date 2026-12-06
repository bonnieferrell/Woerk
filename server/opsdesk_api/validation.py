"""Request models. Limits match src/utils/validation.ts in the web app, so the
API accepts exactly what the forms accept. JSON uses camelCase field names."""

from __future__ import annotations

from typing import Annotated, Any, Literal, TypeVar

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    ValidationError,
    field_validator,
    model_validator,
)
from pydantic.alias_generators import to_camel

from .errors import InvalidRequestError

TicketStatus = Literal["open", "in_progress", "waiting", "resolved", "closed"]
OrderStatus = Literal["pending", "processing", "shipped", "delivered", "cancelled"]
Priority = Literal["low", "medium", "high", "urgent"]
Role = Literal["agent", "admin"]

TICKET_STATUSES: tuple[str, ...] = ("open", "in_progress", "waiting", "resolved", "closed")
ORDER_STATUSES: tuple[str, ...] = ("pending", "processing", "shipped", "delivered", "cancelled")
PRIORITIES: tuple[str, ...] = ("low", "medium", "high", "urgent")

EMAIL_PATTERN = r"^[^\s@]+@[^\s@]+\.[^\s@]+$"

Subject = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
PersonName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Email = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=254, pattern=EMAIL_PATTERN),
]
Sku = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
# strict=True: 1.5, "2" and true are rejected rather than coerced.
Quantity = Annotated[int, Field(strict=True, ge=1, le=999)]
Price = Annotated[float, Field(ge=0, le=1_000_000, allow_inf_nan=False)]
TicketId = Annotated[str, StringConstraints(min_length=1, max_length=32)]


class ApiModel(BaseModel):
    """Base for request bodies: camelCase in JSON, unknown fields rejected."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        str_strip_whitespace=True,
    )


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str) and not value.strip():
        return None
    return value


class TicketCreate(ApiModel):
    subject: Subject
    description: Description
    status: TicketStatus = "open"
    priority: Priority = "medium"
    assignee: PersonName | None = None
    linked_order_id: TicketId | None = None

    _blank_assignee = field_validator("assignee", "linked_order_id", mode="before")(_blank_to_none)


class TicketUpdate(ApiModel):
    """Partial update. Only fields present in the body change; assignee may be null."""

    status: TicketStatus | None = None
    priority: Priority | None = None
    assignee: PersonName | None = None
    subject: Subject | None = None
    description: Description | None = None

    _blank_assignee = field_validator("assignee", mode="before")(_blank_to_none)

    @model_validator(mode="after")
    def _at_least_one_field(self) -> TicketUpdate:
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update.")
        for name in ("status", "priority", "subject", "description"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null.")
        return self


class BulkStatusUpdate(ApiModel):
    ids: Annotated[list[TicketId], Field(min_length=1, max_length=500)]
    status: TicketStatus


class OrderItemIn(ApiModel):
    sku: Sku
    name: PersonName
    quantity: Quantity
    price: Price


class OrderCreate(ApiModel):
    customer_name: PersonName
    customer_email: Email
    status: OrderStatus = "pending"
    items: Annotated[list[OrderItemIn], Field(min_length=1, max_length=50)]


class OrderStatusUpdate(ApiModel):
    status: OrderStatus


class CommentCreate(ApiModel):
    body: Description


class LoginRequest(ApiModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=254)]
    password: Annotated[str, StringConstraints(min_length=1, max_length=256)]


class UserUpdate(ApiModel):
    name: PersonName | None = None
    role: Role | None = None

    @model_validator(mode="after")
    def _at_least_one_field(self) -> UserUpdate:
        if self.name is None and self.role is None:
            raise ValueError("Provide a name or a role to change.")
        return self


class PasswordChange(ApiModel):
    current_password: Annotated[str, StringConstraints(min_length=1, max_length=256)]
    new_password: Annotated[str, StringConstraints(min_length=10, max_length=256)]

    @model_validator(mode="after")
    def _must_differ(self) -> PasswordChange:
        if self.current_password == self.new_password:
            raise ValueError("The new password must be different from the current one.")
        return self


class UserCreate(ApiModel):
    email: Email
    name: PersonName
    password: Annotated[str, StringConstraints(min_length=10, max_length=256)]
    role: Role = "agent"


TicketSort = Literal[
    "updatedAt",
    "-updatedAt",
    "createdAt",
    "-createdAt",
    "priority",
    "-priority",
    "status",
    "-status",
    "subject",
    "-subject",
    "id",
    "-id",
]


class TicketQuery(ApiModel):
    """Query string for GET /api/tickets."""

    status: list[TicketStatus] = []
    priority: list[Priority] = []
    q: Annotated[str, StringConstraints(max_length=200)] = ""
    assignee: Annotated[str, StringConstraints(max_length=120)] | None = None
    linked_order_id: TicketId | None = None
    sort: TicketSort = "-updatedAt"
    page: Annotated[int, Field(ge=1)] = 1
    page_size: Annotated[int, Field(ge=1, le=10_000)] = 25

    @model_validator(mode="after")
    def _cap_page_size(self) -> TicketQuery:
        # Only the CSV export may ask for more than 100 rows at once; it builds
        # its query internally, so anything coming from a client is capped.
        if self.page_size > 100 and "page_size" in self.model_fields_set:
            raise ValueError("pageSize must be at most 100.")
        return self


class OrderQuery(ApiModel):
    status: list[OrderStatus] = []
    q: Annotated[str, StringConstraints(max_length=200)] = ""
    page: Annotated[int, Field(ge=1)] = 1
    page_size: Annotated[int, Field(ge=1, le=100)] = 25


M = TypeVar("M", bound=BaseModel)


def parse(model: type[M], data: Any) -> M:
    """Validate data against model, turning failures into a 400 with per-field details."""
    if data is None:
        raise InvalidRequestError("Request body must be a JSON object.")
    try:
        return model.model_validate(data)
    except ValidationError as exc:
        details = [
            {
                "field": ".".join(str(part) for part in err["loc"]) or None,
                "message": err["msg"],
            }
            for err in exc.errors(include_url=False, include_input=False)
        ]
        first = details[0]
        prefix = f"{first['field']}: " if first["field"] else ""
        raise InvalidRequestError(f"{prefix}{first['message']}", details=details) from None


def parse_query(model: type[M], args: Any, list_fields: tuple[str, ...] = ()) -> M:
    """Like parse(), for a MultiDict query string; list_fields may repeat or be comma-separated."""
    data: dict[str, Any] = {}
    for key in args:
        values = args.getlist(key)
        if key in list_fields:
            data[key] = [v for value in values for v in value.split(",") if v]
        else:
            data[key] = values[-1]
    return parse(model, data)
