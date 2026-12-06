import type { Priority, Ticket, TicketStatus } from "../types";

export interface TicketFilters {
  search: string;
  status: TicketStatus | "all";
  priority: Priority | "all";
  /** "all", UNASSIGNED for tickets with no assignee, or an assignee's name. */
  assignee: string;
}

/** Assignee filter value meaning "tickets nobody is assigned to". */
export const UNASSIGNED = "__unassigned__";

export const DEFAULT_TICKET_FILTERS: TicketFilters = {
  search: "",
  status: "all",
  priority: "all",
  assignee: "all",
};

// Pure function, deliberately kept outside the component tree: it's easy to
// unit test in isolation and easy to reuse (e.g. for a future export/CSV
// feature) without dragging React along with it.
export function filterTickets(tickets: Ticket[], filters: TicketFilters): Ticket[] {
  const search = filters.search.trim().toLowerCase();

  return tickets.filter((ticket) => {
    if (filters.status !== "all" && ticket.status !== filters.status) return false;
    if (filters.priority !== "all" && ticket.priority !== filters.priority) return false;
    if (filters.assignee === UNASSIGNED) {
      if (ticket.assignee !== null) return false;
    } else if (filters.assignee !== "all" && ticket.assignee !== filters.assignee) {
      return false;
    }
    if (search.length === 0) return true;

    const haystack = `${ticket.subject} ${ticket.id} ${ticket.assignee ?? ""}`.toLowerCase();
    return haystack.includes(search);
  });
}
