import { PRIORITIES, TICKET_STATUSES, type Priority, type TicketStatus } from "../types";
import { DEFAULT_TICKET_FILTERS, type TicketFilters } from "./filterTickets";
import { DEFAULT_TICKET_SORT, type TicketSort, type TicketSortKey } from "./sortTickets";
import type { PageKey } from "../navigation";

// The ticket view (search, filters, sort) and the open tab live in the query
// string, so a filtered list can be bookmarked, shared or reloaded. Only
// values that differ from the defaults are written; anything unrecognised in
// the URL falls back to the default instead of breaking the page.

const SORT_KEYS: TicketSortKey[] = ["id", "subject", "status", "priority", "assignee", "updatedAt"];
const PAGES: PageKey[] = ["dashboard", "tickets", "orders", "team"];

export interface TicketView {
  filters: TicketFilters;
  sort: TicketSort;
}

export function readTicketView(search: string): TicketView {
  const params = new URLSearchParams(search);
  const status = params.get("status");
  const priority = params.get("priority");
  const sortParam = params.get("sort") ?? "";
  const descending = sortParam.startsWith("-");
  const sortKey = (descending ? sortParam.slice(1) : sortParam) as TicketSortKey;

  return {
    filters: {
      search: (params.get("q") ?? "").slice(0, 200),
      status: TICKET_STATUSES.includes(status as TicketStatus)
        ? (status as TicketStatus)
        : DEFAULT_TICKET_FILTERS.status,
      priority: PRIORITIES.includes(priority as Priority)
        ? (priority as Priority)
        : DEFAULT_TICKET_FILTERS.priority,
      assignee: params.get("assignee")?.slice(0, 120) || DEFAULT_TICKET_FILTERS.assignee,
    },
    sort: SORT_KEYS.includes(sortKey)
      ? { key: sortKey, direction: descending ? "desc" : "asc" }
      : DEFAULT_TICKET_SORT,
  };
}

/** Query parameters for a ticket view; null means "remove it" (it is the default). */
export function ticketViewParams(view: TicketView): Record<string, string | null> {
  const { filters, sort } = view;
  const isDefaultSort =
    sort.key === DEFAULT_TICKET_SORT.key && sort.direction === DEFAULT_TICKET_SORT.direction;
  return {
    q: filters.search.trim() || null,
    status: filters.status === "all" ? null : filters.status,
    priority: filters.priority === "all" ? null : filters.priority,
    assignee: filters.assignee === "all" ? null : filters.assignee,
    sort: isDefaultSort ? null : `${sort.direction === "desc" ? "-" : ""}${sort.key}`,
  };
}

export function readPage(search: string): PageKey {
  const view = new URLSearchParams(search).get("view");
  return PAGES.includes(view as PageKey) ? (view as PageKey) : "dashboard";
}

export function pageParams(page: PageKey): Record<string, string | null> {
  return { view: page === "dashboard" ? null : page };
}

/** Applies params to a query string, removing nulls, and returns "?..." or "". */
export function mergeQuery(search: string, changes: Record<string, string | null>): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Replaces the current URL's query without adding a history entry. */
export function replaceQuery(changes: Record<string, string | null>): void {
  const { pathname, search, hash } = window.location;
  const next = mergeQuery(search, changes);
  if (next !== search)
    window.history.replaceState(window.history.state, "", `${pathname}${next}${hash}`);
}
