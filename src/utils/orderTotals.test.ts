import { describe, expect, it } from "vitest";
import { calculateOrderTotal } from "./orderTotals";

describe("calculateOrderTotal", () => {
  it("returns 0 for an order with no lines", () => {
    expect(calculateOrderTotal([])).toBe(0);
  });

  it("multiplies price by quantity and sums the lines", () => {
    expect(
      calculateOrderTotal([
        { sku: "A", name: "A", quantity: 2, price: 18.5 },
        { sku: "B", name: "B", quantity: 1, price: 64 },
      ])
    ).toBe(101);
  });

  it("is exact to the cent where naive float arithmetic is not", () => {
    // 0.1 * 3 === 0.30000000000000004 in floating point.
    expect(calculateOrderTotal([{ sku: "A", name: "A", quantity: 3, price: 0.1 }])).toBe(0.3);
    expect(calculateOrderTotal([{ sku: "B", name: "B", quantity: 3, price: 29.99 }])).toBe(89.97);
  });
});
