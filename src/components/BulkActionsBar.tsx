import { TICKET_STATUSES, type TicketStatus } from "../types";
import { TICKET_STATUS_LABELS } from "../utils/labels";

interface BulkActionsBarProps {
  selectedCount: number;
  onApplyStatus: (status: TicketStatus) => void;
  onClearSelection: () => void;
}

export function BulkActionsBar({
  selectedCount,
  onApplyStatus,
  onClearSelection,
}: BulkActionsBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="bulk-actions-bar" role="region" aria-label="Bulk actions">
      <span aria-live="polite">{selectedCount} selected</span>

      <div className="field field--inline">
        <label htmlFor="bulk-status">Set status</label>
        <select
          id="bulk-status"
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) {
              onApplyStatus(e.target.value as TicketStatus);
              e.target.value = "";
            }
          }}
        >
          <option value="" disabled>
            Choose status
          </option>
          {TICKET_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TICKET_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>

      <button type="button" onClick={onClearSelection}>
        Clear selection
      </button>
    </div>
  );
}
