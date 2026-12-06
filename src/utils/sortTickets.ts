import { PRIORITIES, TICKET_STATUSES, type Ticket } from "../types";

export type TicketSortKey = "id" | "subject" | "status" | "priority" | "assignee" | "updatedAt";
export type SortDirection = "asc" | "desc";

export interface TicketSort {
  key: TicketSortKey;
  direction: SortDirection;
}

/** Most recently updated first: new and active tickets come to the top. */
export const DEFAULT_TICKET_SORT: TicketSort = { key: "updatedAt", direction: "desc" };

/** The direction a column starts in when first clicked. */
export function initialDirection(key: TicketSortKey): SortDirection {
  return key === "updatedAt" || key === "priority" ? "desc" : "asc";
}

/** Clicking the current column flips it; clicking another starts at its initial direction. */
export function nextSort(current: TicketSort, key: TicketSortKey): TicketSort {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: initialDirection(key) };
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

function idNumber(id: string): number {
  const n = Number(id.slice(id.lastIndexOf("-") + 1));
  return Number.isFinite(n) ? n : 0;
}

function compare(a: Ticket, b: Ticket, key: TicketSortKey): number {
  switch (key) {
    case "id":
      return idNumber(a.id) - idNumber(b.id);
    case "subject":
      return collator.compare(a.subject, b.subject);
    // Status follows the workflow and priority its importance, not the alphabet.
    case "status":
      return TICKET_STATUSES.indexOf(a.status) - TICKET_STATUSES.indexOf(b.status);
    case "priority":
      return PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
    case "assignee":
      return collator.compare(a.assignee ?? "", b.assignee ?? "");
    case "updatedAt":
      // ISO-8601 UTC strings sort chronologically.
      return a.updatedAt < b.updatedAt ? -1 : a.updatedAt > b.updatedAt ? 1 : 0;
  }
}

/**
 * Returns a sorted copy. Unassigned tickets always come last when sorting by
 * assignee, and ties fall back to the id (newest first) so the order is stable.
 */
export function sortTickets(tickets: readonly Ticket[], sort: TicketSort): Ticket[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  return [...tickets].sort((a, b) => {
    if (sort.key === "assignee" && (a.assignee === null) !== (b.assignee === null)) {
      return a.assignee === null ? 1 : -1;
    }
    return sign * compare(a, b, sort.key) || idNumber(b.id) - idNumber(a.id);
  });
}
