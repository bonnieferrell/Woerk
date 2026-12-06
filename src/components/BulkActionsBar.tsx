import { TICKET_STATUSES, type TicketStatus } from "../types";
import { TICKET_STATUS_LABELS } from "../utils/labels";

interface BulkActionsBarProps {
  selectedCount: number;
  onApplyStatus: (status: TicketStatus) => void;
  onClearSelection: () => void;
  /** Selected tickets that the current filters hide; bulk updates include them. */
  hiddenSelectedCount?: number;
  /** True while a bulk update is in flight; the controls are disabled. */
  isBusy?: boolean;
}

export function BulkActionsBar({
  selectedCount,
  onApplyStatus,
  onClearSelection,
  hiddenSelectedCount = 0,
  isBusy = false,
}: BulkActionsBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="bulk-actions-bar" role="region" aria-label="Bulk actions" aria-busy={isBusy}>
      <span aria-live="polite">
        {selectedCount} selected
        {hiddenSelectedCount > 0 && ` (${hiddenSelectedCount} hidden by filters)`}
        {isBusy && " (updating\u2026)"}
      </span>

      <div className="field field--inline">
        <label htmlFor="bulk-status">Set status</label>
        <select
          id="bulk-status"
          // Controlled and always "": choosing a status is an action, not a
          // setting, so the select snaps back to its prompt afterwards.
          value=""
          disabled={isBusy}
          onChange={(e) => {
            if (e.target.value) onApplyStatus(e.target.value as TicketStatus);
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

      <button type="button" onClick={onClearSelection} disabled={isBusy}>
        Clear selection
      </button>
    </div>
  );
}
