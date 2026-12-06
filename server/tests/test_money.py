import pytest

from opsdesk_api.money import from_cents, to_cents
from opsdesk_api.pagination import Page, escape_like


@pytest.mark.parametrize(
    ("amount", "cents"), [(0, 0), (18.5, 1850), (29.99, 2999), (0.1 + 0.2, 30), (0.005, 1)]
)
def test_to_cents(amount: float, cents: int) -> None:
    assert to_cents(amount) == cents


def test_from_cents() -> None:
    assert from_cents(8997) == 89.97


def test_page_count_rounds_up_and_is_at_least_one() -> None:
    assert Page([], 1, 10, 0).to_json()["pageCount"] == 1
    assert Page([], 1, 10, 21).to_json()["pageCount"] == 3


def test_escape_like_neutralises_wildcards() -> None:
    assert escape_like("50%_off\\") == "50\\%\\_off\\\\"
