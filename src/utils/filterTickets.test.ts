import { describe, expect, it } from "vitest";
import { filterTickets, DEFAULT_TICKET_FILTERS, UNASSIGNED } from "./filterTickets";
import type { Ticket } from "../types";

function makeTicket(overrides: Partial<Ticket>): Ticket {
  return {
    id: "TCK-1",
    subject: "Sample subject",
    description: "desc",
    status: "open",
    priority: "medium",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    assignee: null,
    linkedOrderId: null,
    ...overrides,
  };
}

describe("filterTickets", () => {
  const tickets: Ticket[] = [
    makeTicket({ id: "TCK-1", subject: "Order missing", status: "open", priority: "high" }),
    makeTicket({
      id: "TCK-2",
      subject: "Refund request",
      status: "resolved",
      priority: "low",
      assignee: "Amara",
    }),
    makeTicket({ id: "TCK-3", subject: "Damaged item", status: "open", priority: "urgent" }),
  ];

  it("returns all tickets when filters are at their default", () => {
    expect(filterTickets(tickets, DEFAULT_TICKET_FILTERS)).toHaveLength(3);
  });

  it("filters by status", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, status: "resolved" });
    expect(result.map((t) => t.id)).toEqual(["TCK-2"]);
  });

  it("filters by priority", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, priority: "urgent" });
    expect(result.map((t) => t.id)).toEqual(["TCK-3"]);
  });

  it("matches search against subject case-insensitively", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, search: "REFUND" });
    expect(result.map((t) => t.id)).toEqual(["TCK-2"]);
  });

  it("matches search against assignee", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, search: "amara" });
    expect(result.map((t) => t.id)).toEqual(["TCK-2"]);
  });

  it("combines status, priority, and search filters", () => {
    const result = filterTickets(tickets, {
      search: "item",
      status: "open",
      priority: "urgent",
      assignee: "all",
    });
    expect(result.map((t) => t.id)).toEqual(["TCK-3"]);
  });

  it("returns an empty array when nothing matches", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, search: "nonexistent" });
    expect(result).toHaveLength(0);
  });

  it("filters by assignee name", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, assignee: "Amara" });
    expect(result.map((t) => t.id)).toEqual(["TCK-2"]);
  });

  it("filters to unassigned tickets", () => {
    const result = filterTickets(tickets, { ...DEFAULT_TICKET_FILTERS, assignee: UNASSIGNED });
    expect(result.map((t) => t.id)).toEqual(["TCK-1", "TCK-3"]);
  });

  it("combines the assignee filter with the others", () => {
    const result = filterTickets(tickets, {
      ...DEFAULT_TICKET_FILTERS,
      assignee: UNASSIGNED,
      priority: "urgent",
    });
    expect(result.map((t) => t.id)).toEqual(["TCK-3"]);
  });
});
