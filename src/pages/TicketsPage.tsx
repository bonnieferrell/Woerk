import { useMemo, useState } from "react";
import { useAppData } from "../context/AppDataContext";
import { useToast } from "../context/ToastContext";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useSelection } from "../hooks/useSelection";
import { DEFAULT_TICKET_FILTERS, filterTickets, type TicketFilters } from "../utils/filterTickets";
import { FilterBar } from "../components/FilterBar";
import { TicketTable } from "../components/TicketTable";
import { TicketDetailPanel } from "../components/TicketDetailPanel";
import { BulkActionsBar } from "../components/BulkActionsBar";
import { Modal } from "../components/Modal";
import { TicketForm } from "../components/TicketForm";
import { Pagination } from "../components/Pagination";
import type { TicketStatus } from "../types";
import { TICKET_STATUS_LABELS } from "../utils/labels";
import { errorMessage } from "../utils/errorMessage";

const PAGE_SIZE = 8;

export function TicketsPage() {
  const { tickets, isLoading, updateTicketStatus, bulkUpdateTicketStatus, createTicket } =
    useAppData();
  const { showToast } = useToast();

  const [filters, setFilters] = useState<TicketFilters>(DEFAULT_TICKET_FILTERS);
  const debouncedSearch = useDebouncedValue(filters.search, 200);
  const [page, setPage] = useState(1);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const selection = useSelection<string>();

  // Selection state lives in useSelection, entirely separate from the
  // filtered/paginated view below -- filtering or paging never touches it,
  // which is what keeps a selection intact across both.
  const filteredTickets = useMemo(
    () => filterTickets(tickets, { ...filters, search: debouncedSearch }),
    [tickets, filters, debouncedSearch]
  );

  const pageCount = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visibleTickets = filteredTickets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const visibleIds = visibleTickets.map((t) => t.id);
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

  async function handleStatusChange(ticketId: string, status: TicketStatus) {
    try {
      await updateTicketStatus(ticketId, status);
      showToast(`Ticket ${ticketId} marked ${TICKET_STATUS_LABELS[status].toLowerCase()}.`);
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
          <button type="button" onClick={() => setIsFormOpen(true)}>
            New ticket
          </button>
        </div>

        <FilterBar filters={filters} onChange={handleFiltersChange} />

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
          onToggleSelectAll={handleToggleSelectAll}
        />

        <Pagination page={safePage} pageCount={pageCount} onPageChange={setPage} />
      </div>

      <TicketDetailPanel ticket={activeTicket} onStatusChange={handleStatusChange} />

      <Modal title="New ticket" isOpen={isFormOpen} onClose={() => setIsFormOpen(false)}>
        <TicketForm onSubmit={handleCreateTicket} onCancel={() => setIsFormOpen(false)} />
      </Modal>
    </div>
  );
}
