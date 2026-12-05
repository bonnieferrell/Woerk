import { classNames } from "../utils/classNames";
import type { OrderStatus, TicketStatus } from "../types";

type Status = TicketStatus | OrderStatus;

// Each status gets both a distinct symbol and a text label, not just a
// color, so the status is legible without relying on color perception.
const STATUS_CONFIG: Record<Status, { label: string; symbol: string; className: string }> = {
  open: { label: "Open", symbol: "○", className: "status--open" },
  in_progress: { label: "In progress", symbol: "◐", className: "status--in-progress" },
  waiting: { label: "Waiting", symbol: "◔", className: "status--waiting" },
  resolved: { label: "Resolved", symbol: "●", className: "status--resolved" },
  closed: { label: "Closed", symbol: "✕", className: "status--closed" },
  pending: { label: "Pending", symbol: "○", className: "status--pending" },
  processing: { label: "Processing", symbol: "◐", className: "status--processing" },
  shipped: { label: "Shipped", symbol: "◑", className: "status--shipped" },
  delivered: { label: "Delivered", symbol: "●", className: "status--delivered" },
  cancelled: { label: "Cancelled", symbol: "✕", className: "status--cancelled" },
};

export function StatusBadge({ status }: { status: Status }) {
  const config = STATUS_CONFIG[status];
  return (
    <span className={classNames("status-badge", config.className)}>
      <span aria-hidden="true">{config.symbol}</span>
      <span>{config.label}</span>
    </span>
  );
}
