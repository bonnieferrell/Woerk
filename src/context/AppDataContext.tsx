import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as api from "../api/dataStore";
import type { Order, OrderStatus, Ticket, TicketStatus } from "../types";

interface AppDataValue {
  tickets: Ticket[];
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  createTicket: (input: Omit<Ticket, "id" | "createdAt" | "updatedAt">) => Promise<Ticket>;
  updateTicketStatus: (ticketId: string, status: TicketStatus) => Promise<void>;
  bulkUpdateTicketStatus: (ticketIds: string[], status: TicketStatus) => Promise<void>;
  createOrder: (input: Omit<Order, "id" | "createdAt">) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  getOrderById: (orderId: string | null) => Order | undefined;
}

const AppDataContext = createContext<AppDataValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        // Independent resources are fetched together, not one after the
        // other -- there's no reason the ticket list should wait on the
        // order list to resolve first.
        const [fetchedOrders, fetchedTickets] = await Promise.all([
          api.fetchOrders(),
          api.fetchTickets(),
        ]);
        if (!cancelled) {
          setOrders(fetchedOrders);
          setTickets(fetchedTickets);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load data");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const createTicket = useCallback(
    async (input: Omit<Ticket, "id" | "createdAt" | "updatedAt">) => {
      const created = await api.createTicket(input);
      setTickets((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateTicketStatus = useCallback(async (ticketId: string, status: TicketStatus) => {
    const updated = await api.updateTicketStatus(ticketId, status);
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
  }, []);

  const bulkUpdateTicketStatusFn = useCallback(
    async (ticketIds: string[], status: TicketStatus) => {
      const updated = await api.bulkUpdateTicketStatus(ticketIds, status);
      const updatedById = new Map(updated.map((t) => [t.id, t]));
      setTickets((prev) => prev.map((t) => updatedById.get(t.id) ?? t));
    },
    []
  );

  const createOrder = useCallback(async (input: Omit<Order, "id" | "createdAt">) => {
    const created = await api.createOrder(input);
    setOrders((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const updated = await api.updateOrderStatus(orderId, status);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
  }, []);

  const getOrderById = useCallback(
    (orderId: string | null) => (orderId ? orders.find((o) => o.id === orderId) : undefined),
    [orders]
  );

  const value = useMemo<AppDataValue>(
    () => ({
      tickets,
      orders,
      isLoading,
      error,
      createTicket,
      updateTicketStatus,
      bulkUpdateTicketStatus: bulkUpdateTicketStatusFn,
      createOrder,
      updateOrderStatus,
      getOrderById,
    }),
    [
      tickets,
      orders,
      isLoading,
      error,
      createTicket,
      updateTicketStatus,
      bulkUpdateTicketStatusFn,
      createOrder,
      updateOrderStatus,
      getOrderById,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used within an AppDataProvider");
  }
  return ctx;
}
