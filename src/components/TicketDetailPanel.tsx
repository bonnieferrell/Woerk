import { useAppData } from "../context/AppDataContext";
import { formatDate } from "../utils/formatDate";
import { formatCurrency } from "../utils/formatCurrency";
import { StatusBadge } from "./StatusBadge";
import { PriorityBadge } from "./PriorityBadge";
import { TICKET_STATUSES, type Ticket } from "../types";
import { TICKET_STATUS_LABELS } from "../utils/labels";

interface TicketDetailPanelProps {
  ticket: Ticket | null;
  onStatusChange: (ticketId: string, status: Ticket["status"]) => void;
}

export function TicketDetailPanel({ ticket, onStatusChange }: TicketDetailPanelProps) {
  const { getOrderById } = useAppData();

  if (!ticket) {
    return (
      <aside className="detail-panel" aria-label="Ticket details">
        <p className="empty-state">Select a ticket to see its details.</p>
      </aside>
    );
  }

  const linkedOrder = getOrderById(ticket.linkedOrderId);

  return (
    <aside className="detail-panel" aria-label={`Details for ticket ${ticket.id}`}>
      <h2>{ticket.subject}</h2>
      <p className="detail-meta">
        {ticket.id} &middot; Created {formatDate(ticket.createdAt)}
      </p>

      <div className="detail-row">
        <StatusBadge status={ticket.status} />
        <PriorityBadge priority={ticket.priority} />
      </div>

      <p>{ticket.description}</p>

      <div className="field">
        <label htmlFor="ticket-status-select">Status</label>
        <select
          id="ticket-status-select"
          value={ticket.status}
          onChange={(e) => onStatusChange(ticket.id, e.target.value as Ticket["status"])}
        >
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TICKET_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>

      <section aria-label="Linked order">
        <h3>Linked order</h3>
        {linkedOrder ? (
          <div className="linked-order-card">
            <p>
              <strong>{linkedOrder.id}</strong> &middot; {linkedOrder.customerName}
            </p>
            <p>{formatCurrency(linkedOrder.total)}</p>
            <StatusBadge status={linkedOrder.status} />
          </div>
        ) : (
          <p className="empty-state">No order linked to this ticket.</p>
        )}
      </section>
    </aside>
  );
}
