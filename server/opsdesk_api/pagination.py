"""Page metadata shared by list endpoints."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Page:
    items: list[dict[str, Any]]
    page: int
    page_size: int
    total: int

    def to_json(self) -> dict[str, Any]:
        return {
            "items": self.items,
            "page": self.page,
            "pageSize": self.page_size,
            "total": self.total,
            "pageCount": max(1, -(-self.total // self.page_size)),
        }


def escape_like(text: str) -> str:
    """Escape LIKE wildcards so user input such as '50%' matches literally."""
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
