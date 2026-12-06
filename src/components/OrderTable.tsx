import type { Order } from "../types";
import { OrderRow } from "./OrderRow";

interface OrderTableProps {
  orders: Order[];
  activeOrderId: string | null;
  onOpen: (id: string) => void;
}

export function OrderTable({ orders, activeOrderId, onOpen }: OrderTableProps) {
  if (orders.length === 0) {
    return <p className="empty-state">No orders yet.</p>;
  }

  return (
    <table className="ticket-table">
      <caption className="visually-hidden">Orders</caption>
      <thead>
        <tr>
          <th scope="col">ID</th>
          <th scope="col">Customer</th>
          <th scope="col">Status</th>
          <th scope="col">Total</th>
          <th scope="col">Created</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            isActive={order.id === activeOrderId}
            onOpen={onOpen}
          />
        ))}
      </tbody>
    </table>
  );
}
