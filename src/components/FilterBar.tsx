import { PRIORITIES, TICKET_STATUSES } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "../utils/labels";
import { UNASSIGNED, type TicketFilters } from "../utils/filterTickets";
import { SearchInput } from "./SearchInput";

interface FilterBarProps {
  filters: TicketFilters;
  onChange: (filters: TicketFilters) => void;
  /** Names to offer in the assignee filter. */
  assignees?: string[];
}

export function FilterBar({ filters, onChange, assignees = [] }: FilterBarProps) {
  // Keep a selected name available even if no ticket currently has it.
  const assigneeOptions =
    filters.assignee !== "all" &&
    filters.assignee !== UNASSIGNED &&
    !assignees.includes(filters.assignee)
      ? [...assignees, filters.assignee]
      : assignees;

  return (
    <div className="filter-bar" role="search">
      <SearchInput
        id="ticket-search"
        label="Search tickets"
        value={filters.search}
        onChange={(search) => onChange({ ...filters, search })}
        placeholder="Subject, ID, or assignee"
      />

      <div className="field">
        <label htmlFor="status-filter">Status</label>
        <select
          id="status-filter"
          value={filters.status}
          onChange={(e) =>
            onChange({ ...filters, status: e.target.value as TicketFilters["status"] })
          }
        >
          <option value="all">All statuses</option>
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TICKET_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="priority-filter">Priority</label>
        <select
          id="priority-filter"
          value={filters.priority}
          onChange={(e) =>
            onChange({ ...filters, priority: e.target.value as TicketFilters["priority"] })
          }
        >
          <option value="all">All priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="assignee-filter">Assigned to</label>
        <select
          id="assignee-filter"
          value={filters.assignee}
          onChange={(e) => onChange({ ...filters, assignee: e.target.value })}
        >
          <option value="all">Anyone</option>
          <option value={UNASSIGNED}>Unassigned</option>
          {assigneeOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
