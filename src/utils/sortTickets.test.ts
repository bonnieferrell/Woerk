import { describe, expect, it } from "vitest";
import type { Ticket } from "../types";
import { DEFAULT_TICKET_SORT, nextSort, sortTickets } from "./sortTickets";

function ticket(id: number, overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: `TCK-${id}`,
    subject: `Subject ${id}`,
    description: "",
    status: "open",
    priority: "medium",
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    assignee: null,
    linkedOrderId: null,
    ...overrides,
  };
}

const ids = (list: Ticket[]) => list.map((t) => t.id);

describe("sortTickets", () => {
  it("defaults to most recently updated first", () => {
    const list = [
      ticket(1, { updatedAt: "2026-06-01T00:00:00.000Z" }),
      ticket(2, { updatedAt: "2026-06-03T00:00:00.000Z" }),
      ticket(3, { updatedAt: "2026-06-02T00:00:00.000Z" }),
    ];
    expect(ids(sortTickets(list, DEFAULT_TICKET_SORT))).toEqual(["TCK-2", "TCK-3", "TCK-1"]);
  });

  it("sorts ids numerically, not as text", () => {
    const list = [ticket(10), ticket(9), ticket(100)];
    expect(ids(sortTickets(list, { key: "id", direction: "asc" }))).toEqual([
      "TCK-9",
      "TCK-10",
      "TCK-100",
    ]);
  });

  it("sorts priority by importance and status by workflow", () => {
    const list = [
      ticket(1, { priority: "low", status: "closed" }),
      ticket(2, { priority: "urgent", status: "open" }),
      ticket(3, { priority: "high", status: "waiting" }),
    ];
    expect(ids(sortTickets(list, { key: "priority", direction: "desc" }))).toEqual([
      "TCK-2",
      "TCK-3",
      "TCK-1",
    ]);
    expect(ids(sortTickets(list, { key: "status", direction: "asc" }))).toEqual([
      "TCK-2",
      "TCK-3",
      "TCK-1",
    ]);
  });

  it("sorts text case-insensitively and keeps unassigned tickets last both ways", () => {
    const list = [
      ticket(1, { assignee: "ben" }),
      ticket(2, { assignee: null }),
      ticket(3, { assignee: "Ana" }),
    ];
    expect(ids(sortTickets(list, { key: "assignee", direction: "asc" }))).toEqual([
      "TCK-3",
      "TCK-1",
      "TCK-2",
    ]);
    expect(ids(sortTickets(list, { key: "assignee", direction: "desc" }))).toEqual([
      "TCK-1",
      "TCK-3",
      "TCK-2",
    ]);
  });

  it("breaks ties by newest id and does not mutate its input", () => {
    const list = [ticket(1), ticket(3), ticket(2)];
    const sorted = sortTickets(list, { key: "subject", direction: "asc" });
    expect(ids(list)).toEqual(["TCK-1", "TCK-3", "TCK-2"]);
    expect(ids(sortTickets(list, { key: "status", direction: "asc" }))).toEqual([
      "TCK-3",
      "TCK-2",
      "TCK-1",
    ]);
    expect(sorted).not.toBe(list);
  });
});

describe("nextSort", () => {
  it("flips the direction of the current column", () => {
    expect(nextSort({ key: "subject", direction: "asc" }, "subject")).toEqual({
      key: "subject",
      direction: "desc",
    });
  });

  it("starts new columns in their natural direction", () => {
    expect(nextSort(DEFAULT_TICKET_SORT, "subject")).toEqual({ key: "subject", direction: "asc" });
    expect(nextSort(DEFAULT_TICKET_SORT, "priority")).toEqual({
      key: "priority",
      direction: "desc",
    });
  });
});
