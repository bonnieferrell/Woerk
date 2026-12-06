import { useEffect, useRef } from "react";
import type { Ticket } from "../types";
import type { TicketSort, TicketSortKey } from "../utils/sortTickets";
import { TicketRow } from "./TicketRow";

const COLUMNS: { key: TicketSortKey; label: string }[] = [
  { key: "id", label: "ID" },
  { key: "subject", label: "Subject" },
  { key: "status", label: "Status" },
  { key: "priority", label: "Priority" },
  { key: "assignee", label: "Assignee" },
  { key: "updatedAt", label: "Updated" },
];

interface TicketTableProps {
  tickets: Ticket[];
  activeTicketId: string | null;
  isSelected: (id: string) => boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (id: string) => void;
  allVisibleSelected: boolean;
  /** True when at least one, but not every, visible ticket is selected. */
  someVisibleSelected?: boolean;
  onToggleSelectAll: () => void;
  /** Current sort; when given with onSortChange, column headers become sort buttons. */
  sort?: TicketSort;
  onSortChange?: (key: TicketSortKey) => void;
}

export function TicketTable({
  tickets,
  activeTicketId,
  isSelected,
  onToggleSelect,
  onOpen,
  allVisibleSelected,
  someVisibleSelected = false,
  onToggleSelectAll,
  sort,
  onSortChange,
}: TicketTableProps) {
  const selectAllRef = useRef<HTMLInputElement>(null);

  // "indeterminate" is a DOM property with no HTML attribute, so it has to be
  // set imperatively. It shows (and exposes to assistive tech as "mixed")
  // that only part of the visible page is selected.
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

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
              ref={selectAllRef}
              type="checkbox"
              checked={allVisibleSelected}
              onChange={onToggleSelectAll}
              aria-label="Select all visible tickets"
            />
          </th>
          {COLUMNS.map((column) => {
            const isSorted = sort?.key === column.key;
            const ariaSort = isSorted
              ? sort.direction === "asc"
                ? "ascending"
                : "descending"
              : undefined;
            return (
              <th key={column.key} scope="col" aria-sort={ariaSort}>
                {onSortChange ? (
                  <button
                    type="button"
                    className="sort-button"
                    onClick={() => onSortChange(column.key)}
                  >
                    {column.label}
                    <span aria-hidden="true" className="sort-indicator">
                      {isSorted ? (sort.direction === "asc" ? "\u25B2" : "\u25BC") : ""}
                    </span>
                  </button>
                ) : (
                  column.label
                )}
              </th>
            );
          })}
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
