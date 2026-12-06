import { useAppData } from "../context/AppDataContext";
import { PRIORITIES, TICKET_STATUSES } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "../utils/labels";
import type { TicketStats } from "../utils/ticketStats";

export function DashboardSummary({ stats }: { stats: TicketStats }) {
  const { orders } = useAppData();
  const largestPriority = Math.max(1, ...PRIORITIES.map((p) => stats.openByPriority[p]));

  return (
    <>
      <section aria-label="Summary">
        <div className="stat-grid">
          {TICKET_STATUSES.map((status) => (
            <div key={status} className="stat-card">
              <span className="stat-card__value">{stats.byStatus[status]}</span>
              <span className="stat-card__label">{TICKET_STATUS_LABELS[status]}</span>
            </div>
          ))}
          <div className="stat-card stat-card--warning">
            <span className="stat-card__value">{stats.urgentOpen}</span>
            <span className="stat-card__label">Urgent &amp; unresolved</span>
          </div>
          <div className="stat-card stat-card--warning">
            <span className="stat-card__value">{stats.unassignedOpen}</span>
            <span className="stat-card__label">Unassigned &amp; unresolved</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__value">{orders.length}</span>
            <span className="stat-card__label">Total orders</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="priority-breakdown-heading">
        <h2 id="priority-breakdown-heading">Open tickets by priority</h2>
        {/* A list of numbers first; the bars only repeat them visually. */}
        <ul className="bar-list">
          {[...PRIORITIES].reverse().map((priority) => {
            const count = stats.openByPriority[priority];
            return (
              <li key={priority}>
                <span className="bar-list__label">{PRIORITY_LABELS[priority]}</span>
                <span className="bar-list__track" aria-hidden="true">
                  <span
                    className={`bar-list__bar bar--${priority}`}
                    style={{ width: `${(count / largestPriority) * 100}%` }}
                  />
                </span>
                <span className="bar-list__value">{count}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
