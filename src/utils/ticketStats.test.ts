import { describe, expect, it } from "vitest";
import type { Ticket } from "../types";
import { computeTicketStats, isOpen } from "./ticketStats";

function ticket(id: number, overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: `TCK-${id}`,
    subject: "s",
    description: "",
    status: "open",
    priority: "medium",
    createdAt: `2026-06-${String(10 + id).padStart(2, "0")}T00:00:00.000Z`,
    updatedAt: "2026-06-30T00:00:00.000Z",
    assignee: "Ana",
    linkedOrderId: null,
    ...overrides,
  };
}

describe("computeTicketStats", () => {
  const tickets = [
    ticket(1, { status: "waiting", priority: "urgent", assignee: null }),
    ticket(2, { status: "closed", priority: "urgent", assignee: null }),
    ticket(3, { status: "in_progress", priority: "low" }),
    ticket(4, { status: "resolved", priority: "high" }),
    ticket(0, { status: "open", priority: "urgent", assignee: null }),
  ];
  const stats = computeTicketStats(tickets, 2);

  it("counts every status, including those with no tickets", () => {
    expect(stats.byStatus).toEqual({ open: 1, in_progress: 1, waiting: 1, resolved: 1, closed: 1 });
  });

  it("only counts open, in-progress and waiting tickets as open work", () => {
    expect(stats.openTotal).toBe(3);
    expect(stats.openByPriority).toEqual({ low: 1, medium: 0, high: 0, urgent: 2 });
    expect(stats.urgentOpen).toBe(2);
    expect(stats.unassignedOpen).toBe(2);
  });

  it("lists the longest-waiting open tickets first, limited to the requested count", () => {
    expect(stats.oldestOpen.map((t) => t.id)).toEqual(["TCK-0", "TCK-1"]);
  });

  it("handles an empty list", () => {
    const empty = computeTicketStats([]);
    expect(empty.openTotal).toBe(0);
    expect(empty.oldestOpen).toEqual([]);
  });
});

describe("isOpen", () => {
  it("treats resolved and closed tickets as done", () => {
    expect(isOpen(ticket(1, { status: "waiting" }))).toBe(true);
    expect(isOpen(ticket(1, { status: "resolved" }))).toBe(false);
  });
});
