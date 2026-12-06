import {
  PRIORITIES,
  TICKET_STATUSES,
  type Priority,
  type Ticket,
  type TicketStatus,
} from "../types";

/** Statuses that still need work from the support team. */
export const OPEN_STATUSES: readonly TicketStatus[] = ["open", "in_progress", "waiting"];

export function isOpen(ticket: Ticket): boolean {
  return OPEN_STATUSES.includes(ticket.status);
}

export interface TicketStats {
  byStatus: Record<TicketStatus, number>;
  openByPriority: Record<Priority, number>;
  openTotal: number;
  urgentOpen: number;
  unassignedOpen: number;
  /** Open tickets that have waited longest since they were created, oldest first. */
  oldestOpen: Ticket[];
}

export function computeTicketStats(tickets: readonly Ticket[], oldestCount = 5): TicketStats {
  const byStatus = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0])) as Record<
    TicketStatus,
    number
  >;
  const openByPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0])) as Record<
    Priority,
    number
  >;
  let unassignedOpen = 0;
  const open: Ticket[] = [];

  for (const ticket of tickets) {
    byStatus[ticket.status] += 1;
    if (!isOpen(ticket)) continue;
    open.push(ticket);
    openByPriority[ticket.priority] += 1;
    if (ticket.assignee === null) unassignedOpen += 1;
  }

  const oldestOpen = open
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
    .slice(0, oldestCount);

  return {
    byStatus,
    openByPriority,
    openTotal: open.length,
    urgentOpen: openByPriority.urgent,
    unassignedOpen,
    oldestOpen,
  };
}
