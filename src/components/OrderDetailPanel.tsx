import { ORDER_STATUSES, type Order } from "../types";
import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { ORDER_STATUS_LABELS } from "../utils/labels";
import { StatusBadge } from "./StatusBadge";

interface OrderDetailPanelProps {
  order: Order | null;
  onStatusChange: (orderId: string, status: Order["status"]) => void;
}

export function OrderDetailPanel({ order, onStatusChange }: OrderDetailPanelProps) {
  if (!order) {
    return (
      <aside className="detail-panel" aria-label="Order details">
        <p className="empty-state">Select an order to see its details.</p>
      </aside>
    );
  }

  return (
    <aside className="detail-panel" aria-label={`Details for order ${order.id}`}>
      <h2>{order.id}</h2>
      <p className="detail-meta">
        {order.customerName} &middot; {order.customerEmail}
      </p>

      <StatusBadge status={order.status} />

      <div className="field">
        <label htmlFor="order-status-select">Status</label>
        <select
          id="order-status-select"
          value={order.status}
          onChange={(e) => onStatusChange(order.id, e.target.value as Order["status"])}
        >
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>

      <section aria-label="Order items">
        <h3>Items</h3>
        <ul className="order-items">
          {order.items.map((item, index) => (
            // SKU alone is not guaranteed unique per order by the API
            // contract, so the position disambiguates repeated lines.
            <li key={`${item.sku}-${index}`}>
              {item.quantity} &times; {item.name} at {formatCurrency(item.price)} each
            </li>
          ))}
        </ul>
        <p>
          <strong>Total: {formatCurrency(order.total)}</strong>
        </p>
        <p className="detail-meta">Placed {formatDate(order.createdAt)}</p>
      </section>
    </aside>
  );
}
