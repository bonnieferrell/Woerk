import { useEffect, useId, useState, type FormEvent } from "react";
import { useAppData } from "../context/AppDataContext";
import { formatDate } from "../utils/formatDate";
import { formatCurrency } from "../utils/formatCurrency";
import { StatusBadge } from "./StatusBadge";
import { PriorityBadge } from "./PriorityBadge";
import { TicketActivity } from "./TicketActivity";
import { PRIORITIES, TICKET_STATUSES, type Ticket, type TicketPatch } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "../utils/labels";
import { LIMITS } from "../utils/validation";

interface TicketDetailPanelProps {
  ticket: Ticket | null;
  /** Applies a change; resolves when saved. Failures are reported by the caller. */
  onUpdate: (ticketId: string, patch: TicketPatch) => Promise<void> | void;
  /** Known assignee names, offered as suggestions. */
  assigneeSuggestions?: string[];
  /** Shown only when given (admins signed in to the server). */
  onDelete?: (ticketId: string) => void;
}

export function TicketDetailPanel({
  ticket,
  onUpdate,
  assigneeSuggestions = [],
  onDelete,
}: TicketDetailPanelProps) {
  const { getOrderById } = useAppData();
  const suggestionsId = useId();
  const [assigneeDraft, setAssigneeDraft] = useState(ticket?.assignee ?? "");
  const [isSaving, setIsSaving] = useState(false);

  // Reset the draft whenever another ticket is opened or the saved value changes.
  useEffect(() => {
    setAssigneeDraft(ticket?.assignee ?? "");
  }, [ticket?.id, ticket?.assignee]);

  if (!ticket) {
    return (
      <aside className="detail-panel" aria-label="Ticket details">
        <p className="empty-state">Select a ticket to see its details.</p>
      </aside>
    );
  }

  const linkedOrder = getOrderById(ticket.linkedOrderId);
  const current = ticket;
  const draftAssignee = assigneeDraft.trim() || null;
  const assigneeChanged = draftAssignee !== current.assignee;

  async function save(patch: TicketPatch) {
    setIsSaving(true);
    try {
      await onUpdate(current.id, patch);
    } finally {
      setIsSaving(false);
    }
  }

  function handleAssigneeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assigneeChanged) void save({ assignee: draftAssignee });
  }

  return (
    <aside className="detail-panel" aria-label={`Details for ticket ${current.id}`}>
      <h2>{current.subject}</h2>
      <p className="detail-meta">
        {current.id} &middot; Created {formatDate(current.createdAt)}
      </p>

      <div className="detail-row">
        <StatusBadge status={current.status} />
        <PriorityBadge priority={current.priority} />
      </div>

      <p>{current.description}</p>

      <div className="field">
        <label htmlFor="ticket-status-select">Status</label>
        <select
          id="ticket-status-select"
          value={current.status}
          disabled={isSaving}
          onChange={(e) => void save({ status: e.target.value as Ticket["status"] })}
        >
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TICKET_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="ticket-priority-select">Priority</label>
        <select
          id="ticket-priority-select"
          value={current.priority}
          disabled={isSaving}
          onChange={(e) => void save({ priority: e.target.value as Ticket["priority"] })}
        >
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </div>

      <form className="field assignee-form" onSubmit={handleAssigneeSubmit}>
        <label htmlFor="ticket-assignee-input">Assignee</label>
        <div className="inline-controls">
          <input
            id="ticket-assignee-input"
            list={suggestionsId}
            value={assigneeDraft}
            placeholder="Unassigned"
            maxLength={LIMITS.assigneeMaxLength}
            autoComplete="off"
            onChange={(e) => setAssigneeDraft(e.target.value)}
          />
          <datalist id={suggestionsId}>
            {assigneeSuggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <button type="submit" disabled={!assigneeChanged || isSaving}>
            {draftAssignee === null && current.assignee !== null ? "Unassign" : "Save"}
          </button>
        </div>
      </form>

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

      <TicketActivity ticket={current} />

      {onDelete && (
        <div className="danger-zone">
          <button type="button" className="button--danger" onClick={() => onDelete(current.id)}>
            Delete ticket
          </button>
        </div>
      )}
    </aside>
  );
}
