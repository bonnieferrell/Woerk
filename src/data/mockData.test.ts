import { describe, expect, it } from "vitest";
import { generateMockOrders, generateMockTickets } from "./mockData";

const NOW = Date.parse("2026-06-01T12:00:00.000Z");

describe("generateMockOrders", () => {
  it("produces identical data for identical options, regardless of call history", () => {
    const first = generateMockOrders(10, { now: NOW });
    generateMockOrders(50, { now: NOW }); // an unrelated call in between
    const second = generateMockOrders(10, { now: NOW });
    expect(second).toEqual(first);
  });

  it("produces different data for a different seed", () => {
    const a = generateMockOrders(10, { now: NOW, seed: 1 });
    const b = generateMockOrders(10, { now: NOW, seed: 2 });
    expect(a).not.toEqual(b);
  });

  it("never repeats a SKU within one order and keeps totals consistent with items", () => {
    for (const order of generateMockOrders(200, { now: NOW })) {
      const skus = order.items.map((i) => i.sku);
      expect(new Set(skus).size).toBe(skus.length);
      const expected = order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      expect(order.total).toBe(Math.round(expected * 100) / 100);
    }
  });

  it("assigns sequential, unique ids", () => {
    const orders = generateMockOrders(5, { now: NOW });
    expect(orders.map((o) => o.id)).toEqual([
      "ORD-1000",
      "ORD-1001",
      "ORD-1002",
      "ORD-1003",
      "ORD-1004",
    ]);
  });
});

describe("generateMockTickets", () => {
  it("is deterministic for identical inputs", () => {
    const orders = generateMockOrders(5, { now: NOW });
    expect(generateMockTickets(8, orders, { now: NOW })).toEqual(
      generateMockTickets(8, orders, { now: NOW })
    );
  });

  it("only links tickets to orders that exist", () => {
    const orders = generateMockOrders(5, { now: NOW });
    const ids = new Set(orders.map((o) => o.id));
    for (const ticket of generateMockTickets(40, orders, { now: NOW })) {
      if (ticket.linkedOrderId !== null) expect(ids.has(ticket.linkedOrderId)).toBe(true);
    }
  });

  it("never dates an update in the future or before the ticket was created", () => {
    const orders = generateMockOrders(5, { now: NOW });
    // Large sample so tickets created "today" (offset 0) are certainly included.
    for (const ticket of generateMockTickets(500, orders, { now: NOW })) {
      const created = Date.parse(ticket.createdAt);
      const updated = Date.parse(ticket.updatedAt);
      expect(updated).toBeLessThanOrEqual(NOW);
      expect(updated).toBeGreaterThanOrEqual(created);
    }
  });

  it("never links an order when there are no orders to link", () => {
    const tickets = generateMockTickets(10, [], { now: NOW });
    expect(tickets.every((t) => t.linkedOrderId === null)).toBe(true);
  });
});
