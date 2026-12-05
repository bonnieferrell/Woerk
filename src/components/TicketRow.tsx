import { formatRelativeTime } from "../utils/formatDate";
import { PriorityBadge } from "./PriorityBadge";
import { StatusBadge } from "./StatusBadge";
import { activateRowOnKey } from "../utils/rowActivation";
import type { Ticket } from "../types";

interface TicketRowProps {
  ticket: Ticket;
  isSelected: boolean;
  isActive: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (id: string) => void;
}

export function TicketRow({
  ticket,
  isSelected,
  isActive,
  onToggleSelect,
  onOpen,
}: TicketRowProps) {
  return (
    <tr
      className={isActive ? "ticket-row ticket-row--active" : "ticket-row"}
      aria-current={isActive ? "true" : undefined}
      tabIndex={0}
      onClick={() => onOpen(ticket.id)}
      onKeyDown={(e) => activateRowOnKey(e, () => onOpen(ticket.id))}
    >
      <td onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(ticket.id)}
          aria-label={`Select ticket ${ticket.id}`}
        />
      </td>
      <td>{ticket.id}</td>
      <td>{ticket.subject}</td>
      <td>
        <StatusBadge status={ticket.status} />
      </td>
      <td>
        <PriorityBadge priority={ticket.priority} />
      </td>
      <td>{ticket.assignee ?? "Unassigned"}</td>
      <td>{formatRelativeTime(ticket.updatedAt)}</td>
    </tr>
  );
}
