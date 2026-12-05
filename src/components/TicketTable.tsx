import type { Ticket } from "../types";
import { TicketRow } from "./TicketRow";

interface TicketTableProps {
  tickets: Ticket[];
  activeTicketId: string | null;
  isSelected: (id: string) => boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (id: string) => void;
  allVisibleSelected: boolean;
  onToggleSelectAll: () => void;
}

export function TicketTable({
  tickets,
  activeTicketId,
  isSelected,
  onToggleSelect,
  onOpen,
  allVisibleSelected,
  onToggleSelectAll,
}: TicketTableProps) {
  if (tickets.length === 0) {
    return <p className="empty-state">No tickets match the current filters.</p>;
  }

  return (
    <table className="ticket-table">
      <caption className="visually-hidden">Support tickets</caption>
      <thead>
        <tr>
          <th scope="col">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={onToggleSelectAll}
              aria-label="Select all visible tickets"
            />
          </th>
          <th scope="col">ID</th>
          <th scope="col">Subject</th>
          <th scope="col">Status</th>
          <th scope="col">Priority</th>
          <th scope="col">Assignee</th>
          <th scope="col">Updated</th>
        </tr>
      </thead>
      <tbody>
        {tickets.map((ticket) => (
          <TicketRow
            key={ticket.id}
            ticket={ticket}
            isSelected={isSelected(ticket.id)}
            isActive={ticket.id === activeTicketId}
            onToggleSelect={onToggleSelect}
            onOpen={onOpen}
          />
        ))}
      </tbody>
    </table>
  );
}
