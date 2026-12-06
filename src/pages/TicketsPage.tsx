import { useEffect, useMemo, useState } from "react";
import { useAppData } from "../context/AppDataContext";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useSelection } from "../hooks/useSelection";
import { DEFAULT_TICKET_FILTERS, filterTickets, type TicketFilters } from "../utils/filterTickets";
import {
  DEFAULT_TICKET_SORT,
  nextSort,
  sortTickets,
  type TicketSort,
  type TicketSortKey,
} from "../utils/sortTickets";
import { FilterBar } from "../components/FilterBar";
import { TicketTable } from "../components/TicketTable";
import { TicketDetailPanel } from "../components/TicketDetailPanel";
import { BulkActionsBar } from "../components/BulkActionsBar";
import { Modal } from "../components/Modal";
import { TicketForm } from "../components/TicketForm";
import { Pagination } from "../components/Pagination";
import type { TicketPatch, TicketStatus } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "../utils/labels";
import { errorMessage } from "../utils/errorMessage";
import { downloadTextFile } from "../utils/download";
import { ticketsToCsv } from "../utils/ticketsCsv";
import { readTicketView, replaceQuery, ticketViewParams } from "../utils/urlState";

const PAGE_SIZE = 8;

export function TicketsPage() {
  const { tickets, isLoading, updateTicket, bulkUpdateTicketStatus, createTicket, deleteTicket } =
    useAppData();
  const { state: auth } = useAuth();
  // Deleting is for admins signed in to the server (who are also the only ones the API allows).
  const canDelete = auth.status === "signed-in" && auth.user.role === "admin";
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const { showToast } = useToast();

  // Filters and sort start from the URL, so shared links and reloads restore the view.
  const [initialView] = useState(() => readTicketView(window.location.search));
  const [filters, setFilters] = useState<TicketFilters>(initialView.filters);
  const debouncedSearch = useDebouncedValue(filters.search, 200);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<TicketSort>(initialView.sort);

  // Mirror the view into the URL (using the debounced search, so typing does
  // not rewrite the address bar on every keystroke) and tidy up on leaving.
  useEffect(() => {
    replaceQuery(ticketViewParams({ filters: { ...filters, search: debouncedSearch }, sort }));
  }, [filters, debouncedSearch, sort]);
  useEffect(
    () => () =>
      replaceQuery(
        ticketViewParams({ filters: DEFAULT_TICKET_FILTERS, sort: DEFAULT_TICKET_SORT })
      ),
    []
  );
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const selection = useSelection<string>();

  // Selection state lives in useSelection, entirely separate from the
  // filtered/paginated view below -- filtering or paging never touches it,
  // which is what keeps a selection intact across both.
  const filteredTickets = useMemo(
    () => sortTickets(filterTickets(tickets, { ...filters, search: debouncedSearch }), sort),
    [tickets, filters, debouncedSearch, sort]
  );

  function handleExport() {
    const date = new Date().toISOString().slice(0, 10);
    downloadTextFile(`tickets-${date}.csv`, ticketsToCsv(filteredTickets), "text/csv");
    showToast(`Exported ${filteredTickets.length} ticket(s).`);
  }

  function handleSortChange(key: TicketSortKey) {
    setSort((current) => nextSort(current, key));
    setPage(1);
  }

  const pageCount = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleTickets = filteredTickets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const visibleIds = visibleTickets.map((t) => t.id);

  // Everyone already assigned to a ticket, offered as assignee suggestions.
  const assigneeSuggestions = useMemo(
    () =>
      [...new Set(tickets.map((t) => t.assignee).filter((a): a is string => a !== null))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [tickets]
  );
  const someVisibleSelected = visibleIds.some((id) => selection.isSelected(id));

  // Selected tickets the current filters hide. Bulk actions still apply to
  // them, so the bulk bar says so rather than surprising the user.
  const hiddenSelectedCount = useMemo(() => {
    const shown = new Set(filteredTickets.map((t) => t.id));
    let hidden = 0;
    selection.selectedIds.forEach((id) => {
      if (!shown.has(id)) hidden += 1;
    });
    return hidden;
  }, [filteredTickets, selection.selectedIds]);

  const activeTicket = tickets.find((t) => t.id === activeTicketId) ?? null;

  function handleFiltersChange(next: TicketFilters) {
    setFilters(next);
    setPage(1);
  }

  function handleToggleSelectAll() {
    if (selection.allVisibleSelected(visibleIds)) {
      selection.deselectAllVisible(visibleIds);
    } else {
      selection.selectAllVisible(visibleIds);
    }
  }

  function describePatch(ticketId: string, patch: TicketPatch): string {
    if (patch.status) {
      return `Ticket ${ticketId} marked ${TICKET_STATUS_LABELS[patch.status].toLowerCase()}.`;
    }
    if (patch.priority) {
      return `Ticket ${ticketId} set to ${PRIORITY_LABELS[patch.priority].toLowerCase()} priority.`;
    }
    if (patch.assignee !== undefined) {
      return patch.assignee
        ? `Ticket ${ticketId} assigned to ${patch.assignee}.`
        : `Ticket ${ticketId} unassigned.`;
    }
    return `Ticket ${ticketId} updated.`;
  }

  async function confirmDelete() {
    const ticketId = pendingDeleteId;
    if (!ticketId) return;
    setPendingDeleteId(null);
    try {
      await deleteTicket(ticketId);
      if (activeTicketId === ticketId) setActiveTicketId(null);
      if (selection.isSelected(ticketId)) selection.toggle(ticketId);
      showToast(`Ticket ${ticketId} deleted.`);
    } catch (error) {
      showToast(`Could not delete ticket ${ticketId}: ${errorMessage(error)}`, "error");
    }
  }

  async function handleUpdate(ticketId: string, patch: TicketPatch) {
    try {
      await updateTicket(ticketId, patch);
      showToast(describePatch(ticketId, patch));
    } catch (error) {
      showToast(`Could not update ticket ${ticketId}: ${errorMessage(error)}`, "error");
    }
  }

  async function handleBulkStatus(status: TicketStatus) {
    const ids = Array.from(selection.selectedIds);
    setIsBulkUpdating(true);
    try {
      await bulkUpdateTicketStatus(ids, status);
      showToast(`${ids.length} ticket(s) marked ${TICKET_STATUS_LABELS[status].toLowerCase()}.`);
      selection.clear();
    } catch (error) {
      // Keep the selection so the user can simply try again.
      showToast(`Could not update ${ids.length} ticket(s): ${errorMessage(error)}`, "error");
    } finally {
      setIsBulkUpdating(false);
    }
  }

  async function handleCreateTicket(input: Parameters<typeof createTicket>[0]) {
    const created = await createTicket(input);
    setIsFormOpen(false);
    setActiveTicketId(created.id);
    showToast(`Ticket ${created.id} created.`);
  }

  if (isLoading) {
    return <p aria-live="polite">Loading tickets&hellip;</p>;
  }

  return (
    <div className="page page--split">
      <div className="page__main">
        <div className="page__header">
          <h1>Tickets</h1>
          <div className="page__actions">
            <button
              type="button"
              onClick={handleExport}
              disabled={filteredTickets.length === 0}
              aria-describedby="export-hint"
            >
              Export CSV
            </button>
            <span id="export-hint" className="visually-hidden">
              Downloads the {filteredTickets.length} tickets that match the current filters.
            </span>
            <button type="button" onClick={() => setIsFormOpen(true)}>
              New ticket
            </button>
          </div>
        </div>

        <FilterBar
          filters={filters}
          onChange={handleFiltersChange}
          assignees={assigneeSuggestions}
        />

        <BulkActionsBar
          selectedCount={selection.count}
          onApplyStatus={handleBulkStatus}
          onClearSelection={selection.clear}
          hiddenSelectedCount={hiddenSelectedCount}
          isBusy={isBulkUpdating}
        />

        <TicketTable
          tickets={visibleTickets}
          activeTicketId={activeTicketId}
          isSelected={selection.isSelected}
          onToggleSelect={selection.toggle}
          onOpen={setActiveTicketId}
          allVisibleSelected={selection.allVisibleSelected(visibleIds)}
          someVisibleSelected={someVisibleSelected}
          sort={sort}
          onSortChange={handleSortChange}
          onToggleSelectAll={handleToggleSelectAll}
        />

        <Pagination page={safePage} pageCount={pageCount} onPageChange={setPage} />
      </div>

      <TicketDetailPanel
        ticket={activeTicket}
        onUpdate={handleUpdate}
        assigneeSuggestions={assigneeSuggestions}
        onDelete={canDelete ? setPendingDeleteId : undefined}
      />

      <Modal
        title={`Delete ${pendingDeleteId ?? "ticket"}?`}
        isOpen={pendingDeleteId !== null}
        onClose={() => setPendingDeleteId(null)}
      >
        <p>The ticket, its comments and its history will be removed. This cannot be undone.</p>
        <div className="form-actions">
          <button type="button" onClick={() => setPendingDeleteId(null)}>
            Keep ticket
          </button>
          <button type="button" className="button--danger" onClick={() => void confirmDelete()}>
            Delete
          </button>
        </div>
      </Modal>

      <Modal title="New ticket" isOpen={isFormOpen} onClose={() => setIsFormOpen(false)}>
        <TicketForm onSubmit={handleCreateTicket} onCancel={() => setIsFormOpen(false)} />
      </Modal>
    </div>
  );
}
