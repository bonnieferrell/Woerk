import { useAppData } from "../context/AppDataContext";
import { DashboardSummary } from "../components/DashboardSummary";
import { StatusBadge } from "../components/StatusBadge";
import { formatRelativeTime } from "../utils/formatDate";

export function DashboardPage() {
  const { tickets, isLoading } = useAppData();

  const recentTickets = [...tickets]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  if (isLoading) {
    return <p aria-live="polite">Loading dashboard&hellip;</p>;
  }

  return (
    <div className="page">
      <h1>Dashboard</h1>
      <DashboardSummary />

      <section aria-label="Recently updated tickets">
        <h2>Recently updated</h2>
        <ul className="recent-list">
          {recentTickets.map((ticket) => (
            <li key={ticket.id}>
              <span>{ticket.subject}</span>
              <StatusBadge status={ticket.status} />
              <span className="detail-meta">{formatRelativeTime(ticket.updatedAt)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
