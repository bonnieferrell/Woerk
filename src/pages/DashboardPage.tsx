import { useMemo } from "react";
import { useAppData } from "../context/AppDataContext";
import { DashboardSummary } from "../components/DashboardSummary";
import { StatusBadge } from "../components/StatusBadge";
import { formatRelativeTime } from "../utils/formatDate";
import { computeTicketStats } from "../utils/ticketStats";
import { PriorityBadge } from "../components/PriorityBadge";

const RECENT_COUNT = 5;

export function DashboardPage() {
  const { tickets, isLoading } = useAppData();

  // Only recomputed when tickets change. ISO-8601 UTC timestamps sort
  // correctly as strings, so no Date objects are created per comparison.
  const recentTickets = useMemo(
    () =>
      [...tickets]
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
        .slice(0, RECENT_COUNT),
    [tickets]
  );

  const stats = useMemo(() => computeTicketStats(tickets), [tickets]);

  if (isLoading) {
    return <p aria-live="polite">Loading dashboard&hellip;</p>;
  }

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <DashboardSummary stats={stats} />

      <section aria-labelledby="oldest-heading">
        <h2 id="oldest-heading">Waiting longest</h2>
        {stats.oldestOpen.length === 0 ? (
          <p className="empty-state">No open tickets. Nice work.</p>
        ) : (
          <ul className="recent-list">
            {stats.oldestOpen.map((ticket) => (
              <li key={ticket.id}>
                <span>{ticket.subject}</span>
                <PriorityBadge priority={ticket.priority} />
                <span className="detail-meta">
                  opened {formatRelativeTime(ticket.createdAt)}
                  {ticket.assignee ? ` \u00b7 ${ticket.assignee}` : " \u00b7 unassigned"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading">Recently updated</h2>
        {recentTickets.length === 0 ? (
          <p className="empty-state">No tickets yet.</p>
        ) : (
          <ul className="recent-list">
            {recentTickets.map((ticket) => (
              <li key={ticket.id}>
                <span>{ticket.subject}</span>
                <StatusBadge status={ticket.status} />
                <span className="detail-meta">{formatRelativeTime(ticket.updatedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
