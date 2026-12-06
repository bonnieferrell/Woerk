import type { Order, OrderStatus } from "../types";

export interface OrderFilters {
  search: string;
  status: OrderStatus | "all";
}

export const DEFAULT_ORDER_FILTERS: OrderFilters = { search: "", status: "all" };

/** Orders matching the status and a case-insensitive search over id, customer and email. */
export function filterOrders(orders: readonly Order[], filters: OrderFilters): Order[] {
  const search = filters.search.trim().toLowerCase();
  return orders.filter((order) => {
    if (filters.status !== "all" && order.status !== filters.status) return false;
    if (!search) return true;
    return `${order.id} ${order.customerName} ${order.customerEmail}`
      .toLowerCase()
      .includes(search);
  });
}
