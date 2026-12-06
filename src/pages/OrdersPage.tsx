import { useMemo, useState } from "react";
import { useAppData } from "../context/AppDataContext";
import { useToast } from "../context/ToastContext";
import { OrderTable } from "../components/OrderTable";
import { OrderDetailPanel } from "../components/OrderDetailPanel";
import { Modal } from "../components/Modal";
import { OrderForm } from "../components/OrderForm";
import { SearchInput } from "../components/SearchInput";
import { ORDER_STATUSES, type OrderStatus } from "../types";
import { ORDER_STATUS_LABELS } from "../utils/labels";
import { errorMessage } from "../utils/errorMessage";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { DEFAULT_ORDER_FILTERS, filterOrders, type OrderFilters } from "../utils/filterOrders";

export function OrdersPage() {
  const { orders, tickets, isLoading, updateOrderStatus, createOrder } = useAppData();
  const { showToast } = useToast();

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [filters, setFilters] = useState<OrderFilters>(DEFAULT_ORDER_FILTERS);
  const debouncedSearch = useDebouncedValue(filters.search, 200);
  const visibleOrders = useMemo(
    () => filterOrders(orders, { ...filters, search: debouncedSearch }),
    [orders, filters, debouncedSearch]
  );

  const activeOrder = orders.find((o) => o.id === activeOrderId) ?? null;
  const linkedTickets = useMemo(
    () => (activeOrderId ? tickets.filter((t) => t.linkedOrderId === activeOrderId) : []),
    [tickets, activeOrderId]
  );

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    try {
      await updateOrderStatus(orderId, status);
      showToast(`Order ${orderId} marked ${ORDER_STATUS_LABELS[status].toLowerCase()}.`);
    } catch (error) {
      showToast(`Could not update order ${orderId}: ${errorMessage(error)}`, "error");
    }
  }

  async function handleCreateOrder(input: Parameters<typeof createOrder>[0]) {
    const created = await createOrder(input);
    setIsFormOpen(false);
    setActiveOrderId(created.id);
    showToast(`Order ${created.id} created.`);
  }

  if (isLoading) {
    return <p aria-live="polite">Loading orders&hellip;</p>;
  }

  return (
    <div className="page page--split">
      <div className="page__main">
        <div className="page__header">
          <h1>Orders</h1>
          <button type="button" onClick={() => setIsFormOpen(true)}>
            New order
          </button>
        </div>

        <div className="filter-bar" role="search">
          <SearchInput
            id="order-search"
            label="Search orders"
            value={filters.search}
            onChange={(search) => setFilters({ ...filters, search })}
            placeholder="Order ID, customer or email"
          />
          <div className="field">
            <label htmlFor="order-status-filter">Status</label>
            <select
              id="order-status-filter"
              value={filters.status}
              onChange={(e) =>
                setFilters({ ...filters, status: e.target.value as OrderFilters["status"] })
              }
            >
              <option value="all">All statuses</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {ORDER_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="result-count" aria-live="polite">
          {visibleOrders.length === orders.length
            ? `${orders.length} orders`
            : `${visibleOrders.length} of ${orders.length} orders`}
        </p>

        {visibleOrders.length === 0 ? (
          <p className="empty-state">No orders match the current filters.</p>
        ) : (
          <OrderTable
            orders={visibleOrders}
            activeOrderId={activeOrderId}
            onOpen={setActiveOrderId}
          />
        )}
      </div>

      <OrderDetailPanel
        order={activeOrder}
        onStatusChange={handleStatusChange}
        linkedTickets={linkedTickets}
      />

      <Modal title="New order" isOpen={isFormOpen} onClose={() => setIsFormOpen(false)}>
        <OrderForm onSubmit={handleCreateOrder} onCancel={() => setIsFormOpen(false)} />
      </Modal>
    </div>
  );
}
