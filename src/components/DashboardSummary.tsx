import { useMemo } from "react";
import { useAppData } from "../context/AppDataContext";
import type { TicketStatus } from "../types";

const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting on customer",
  resolved: "Resolved",
  closed: "Closed",
};

export function DashboardSummary() {
  const { tickets, orders } = useAppData();

  // Derived during render from existing state -- this count has no reason
  // to live in its own useState/useEffect pair, since it's fully computed
  // from `tickets` every time `tickets` changes.
  const countsByStatus = useMemo(() => {
    const counts: Record<TicketStatus, number> = {
      open: 0,
      in_progress: 0,
      waiting: 0,
      resolved: 0,
      closed: 0,
    };
    for (const ticket of tickets) {
      counts[ticket.status] += 1;
    }
    return counts;
  }, [tickets]);

  const urgentOpenCount = useMemo(
    () =>
      tickets.filter(
        (t) => t.priority === "urgent" && t.status !== "resolved" && t.status !== "closed"
      ).length,
    [tickets]
  );

  return (
    <section aria-label="Summary">
      <div className="stat-grid">
        {(Object.keys(STATUS_LABEL) as TicketStatus[]).map((status) => (
          <div key={status} className="stat-card">
            <span className="stat-card__value">{countsByStatus[status]}</span>
            <span className="stat-card__label">{STATUS_LABEL[status]}</span>
          </div>
        ))}
        <div className="stat-card stat-card--warning">
          <span className="stat-card__value">{urgentOpenCount}</span>
          <span className="stat-card__label">Urgent &amp; unresolved</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__value">{orders.length}</span>
          <span className="stat-card__label">Total orders</span>
        </div>
      </div>
    </section>
  );
}
