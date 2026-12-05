import { useState } from "react";
import { useAppData } from "../context/AppDataContext";
import { useToast } from "../context/ToastContext";
import { OrderTable } from "../components/OrderTable";
import { OrderDetailPanel } from "../components/OrderDetailPanel";
import { Modal } from "../components/Modal";
import { OrderForm } from "../components/OrderForm";
import type { OrderStatus } from "../types";
import { ORDER_STATUS_LABELS } from "../utils/labels";
import { errorMessage } from "../utils/errorMessage";

export function OrdersPage() {
  const { orders, isLoading, updateOrderStatus, createOrder } = useAppData();
  const { showToast } = useToast();

  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const activeOrder = orders.find((o) => o.id === activeOrderId) ?? null;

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

        <OrderTable orders={orders} activeOrderId={activeOrderId} onOpen={setActiveOrderId} />
      </div>

      <OrderDetailPanel order={activeOrder} onStatusChange={handleStatusChange} />

      <Modal title="New order" isOpen={isFormOpen} onClose={() => setIsFormOpen(false)}>
        <OrderForm onSubmit={handleCreateOrder} onCancel={() => setIsFormOpen(false)} />
      </Modal>
    </div>
  );
}
