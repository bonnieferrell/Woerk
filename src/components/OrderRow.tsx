import type { KeyboardEvent } from "react";
import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { StatusBadge } from "./StatusBadge";
import type { Order } from "../types";

interface OrderRowProps {
  order: Order;
  isActive: boolean;
  onOpen: (id: string) => void;
}

export function OrderRow({ order, isActive, onOpen }: OrderRowProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(order.id);
    }
  }

  return (
    <tr
      className={isActive ? "ticket-row ticket-row--active" : "ticket-row"}
      aria-selected={isActive}
      tabIndex={0}
      onClick={() => onOpen(order.id)}
      onKeyDown={handleKeyDown}
    >
      <td>{order.id}</td>
      <td>{order.customerName}</td>
      <td>
        <StatusBadge status={order.status} />
      </td>
      <td>{formatCurrency(order.total)}</td>
      <td>{formatDate(order.createdAt)}</td>
    </tr>
  );
}
