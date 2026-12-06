import type { OrderItem } from "../types";

/**
 * Sums an order's lines in whole cents, so binary floating point never
 * produces totals such as 89.97000000000001.
 */
export function calculateOrderTotal(items: readonly OrderItem[]): number {
  const cents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  return cents / 100;
}
