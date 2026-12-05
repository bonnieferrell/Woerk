import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { StatusBadge } from "./StatusBadge";
import { activateRowOnKey } from "../utils/rowActivation";
import type { Order } from "../types";

interface OrderRowProps {
  order: Order;
  isActive: boolean;
  onOpen: (id: string) => void;
}

export function OrderRow({ order, isActive, onOpen }: OrderRowProps) {
  return (
    <tr
      className={isActive ? "ticket-row ticket-row--active" : "ticket-row"}
      aria-current={isActive ? "true" : undefined}
      tabIndex={0}
      onClick={() => onOpen(order.id)}
      onKeyDown={(e) => activateRowOnKey(e, () => onOpen(order.id))}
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
