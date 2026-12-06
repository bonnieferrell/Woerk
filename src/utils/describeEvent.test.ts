import { describe, expect, it } from "vitest";
import type { TicketEvent } from "../types";
import { describeEvent } from "./describeEvent";

function event(partial: Partial<TicketEvent>): TicketEvent {
  return {
    id: 1,
    kind: "created",
    from: null,
    to: null,
    createdAt: "2026-06-01T12:00:00.000Z",
    actor: { id: 1, name: "Ana" },
    ...partial,
  };
}

describe("describeEvent", () => {
  it("describes creation and comments", () => {
    expect(describeEvent(event({ kind: "created" }))).toBe("Ana created the ticket");
    expect(describeEvent(event({ kind: "commented" }))).toBe("Ana added a comment");
  });

  it("uses human labels for statuses and priorities", () => {
    expect(
      describeEvent(event({ kind: "status_changed", from: "in_progress", to: "waiting" }))
    ).toBe("Ana changed status from In progress to Waiting on customer");
    expect(describeEvent(event({ kind: "priority_changed", from: "low", to: "urgent" }))).toBe(
      "Ana changed priority from Low to Urgent"
    );
  });

  it("distinguishes assigning, unassigning and reassigning", () => {
    expect(describeEvent(event({ kind: "assignee_changed", from: null, to: "Ben" }))).toBe(
      "Ana assigned it to Ben"
    );
    expect(describeEvent(event({ kind: "assignee_changed", from: "Ben", to: null }))).toBe(
      "Ana unassigned Ben"
    );
    expect(describeEvent(event({ kind: "assignee_changed", from: "Ben", to: "Cy" }))).toBe(
      "Ana reassigned it from Ben to Cy"
    );
  });

  it("falls back to System without an actor and tolerates unknown values", () => {
    expect(describeEvent(event({ actor: null }))).toBe("System created the ticket");
    expect(describeEvent(event({ kind: "status_changed", from: null, to: "archived" }))).toBe(
      "Ana changed status from none to archived"
    );
  });
});
