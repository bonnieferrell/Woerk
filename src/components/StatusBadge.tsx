import { classNames } from "../utils/classNames";
import { ORDER_STATUS_LABELS, TICKET_STATUS_LABELS } from "../utils/labels";
import type { OrderStatus, TicketStatus } from "../types";

type Status = TicketStatus | OrderStatus;

// Each status gets both a distinct symbol and a text label, not just a
// color, so the status is legible without relying on color perception.
// Labels come from the shared label tables so badges, selects and toasts
// always agree.
const STATUS_CONFIG: Record<Status, { label: string; symbol: string; className: string }> = {
  open: { label: TICKET_STATUS_LABELS.open, symbol: "○", className: "status--open" },
  in_progress: {
    label: TICKET_STATUS_LABELS.in_progress,
    symbol: "◐",
    className: "status--in-progress",
  },
  waiting: { label: TICKET_STATUS_LABELS.waiting, symbol: "◔", className: "status--waiting" },
  resolved: { label: TICKET_STATUS_LABELS.resolved, symbol: "●", className: "status--resolved" },
  closed: { label: TICKET_STATUS_LABELS.closed, symbol: "✕", className: "status--closed" },
  pending: { label: ORDER_STATUS_LABELS.pending, symbol: "○", className: "status--pending" },
  processing: {
    label: ORDER_STATUS_LABELS.processing,
    symbol: "◐",
    className: "status--processing",
  },
  shipped: { label: ORDER_STATUS_LABELS.shipped, symbol: "◑", className: "status--shipped" },
  delivered: { label: ORDER_STATUS_LABELS.delivered, symbol: "●", className: "status--delivered" },
  cancelled: { label: ORDER_STATUS_LABELS.cancelled, symbol: "✕", className: "status--cancelled" },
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
