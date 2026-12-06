import { describe, expect, it } from "vitest";
import { ORDER_STATUSES, PRIORITIES, TICKET_STATUSES } from "../types";
import { ORDER_STATUS_LABELS, PRIORITY_LABELS, TICKET_STATUS_LABELS } from "./labels";

describe("labels", () => {
  it("has a non-empty, human-readable label for every enum value", () => {
    const all = [
      ...TICKET_STATUSES.map((s) => TICKET_STATUS_LABELS[s]),
      ...ORDER_STATUSES.map((s) => ORDER_STATUS_LABELS[s]),
      ...PRIORITIES.map((p) => PRIORITY_LABELS[p]),
    ];
    for (const label of all) {
      expect(label.length).toBeGreaterThan(0);
      expect(label).not.toMatch(/_/);
      expect(label[0]).toBe(label[0].toUpperCase());
    }
  });

  it("uses distinct labels within each set", () => {
    const ticket = Object.values(TICKET_STATUS_LABELS);
    const order = Object.values(ORDER_STATUS_LABELS);
    expect(new Set(ticket).size).toBe(ticket.length);
    expect(new Set(order).size).toBe(order.length);
  });
});
