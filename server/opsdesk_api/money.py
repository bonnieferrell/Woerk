"""Money conversion. Stored as integer cents; exchanged as decimal amounts."""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal


def to_cents(amount: float) -> int:
    """18.5 -> 1850. Rounds half up via Decimal(str()), so float noise is harmless."""
    return int((Decimal(str(amount)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def from_cents(cents: int) -> float:
    return cents / 100
