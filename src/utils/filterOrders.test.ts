import { describe, expect, it } from "vitest";
import type { Order } from "../types";
import { DEFAULT_ORDER_FILTERS, filterOrders } from "./filterOrders";

function order(id: string, overrides: Partial<Order> = {}): Order {
  return {
    id,
    customerName: "Ana Lopez",
    customerEmail: "ana@example.com",
    status: "pending",
    total: 10,
    createdAt: "2026-06-01T00:00:00.000Z",
    items: [],
    ...overrides,
  };
}

const orders = [
  order("ORD-1000", { status: "shipped" }),
  order("ORD-1001", { customerName: "Ben Okafor", customerEmail: "ben@shop.example" }),
  order("ORD-1002", { status: "cancelled", customerName: "Chen Wei" }),
];

describe("filterOrders", () => {
  it("returns everything by default", () => {
    expect(filterOrders(orders, DEFAULT_ORDER_FILTERS)).toHaveLength(3);
  });

  it("filters by status", () => {
    const ids = filterOrders(orders, { search: "", status: "cancelled" }).map((o) => o.id);
    expect(ids).toEqual(["ORD-1002"]);
  });

  it("searches id, customer name and email case-insensitively", () => {
    const find = (search: string) =>
      filterOrders(orders, { search, status: "all" }).map((o) => o.id);
    expect(find("ord-1001")).toEqual(["ORD-1001"]);
    expect(find("  CHEN ")).toEqual(["ORD-1002"]);
    expect(find("shop.example")).toEqual(["ORD-1001"]);
    expect(find("nobody")).toEqual([]);
  });

  it("combines search and status", () => {
    expect(filterOrders(orders, { search: "ana", status: "shipped" }).map((o) => o.id)).toEqual([
      "ORD-1000",
    ]);
  });
});
