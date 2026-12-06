import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getApi } from "../api";
import type {
  NewOrderInput,
  NewTicketInput,
  Order,
  OrderStatus,
  Ticket,
  TicketComment,
  TicketEvent,
  TicketPatch,
  TicketStatus,
} from "../types";

interface AppDataValue {
  tickets: Ticket[];
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  createTicket: (input: NewTicketInput) => Promise<Ticket>;
  updateTicketStatus: (ticketId: string, status: TicketStatus) => Promise<void>;
  /** Change any of status, priority and assignee. */
  updateTicket: (ticketId: string, patch: TicketPatch) => Promise<void>;
  fetchComments: (ticketId: string) => Promise<TicketComment[]>;
  fetchEvents: (ticketId: string) => Promise<TicketEvent[]>;
  deleteTicket: (ticketId: string) => Promise<void>;
  /** Posts a comment; the ticket's updatedAt moves to the comment's time. */
  addComment: (ticketId: string, body: string) => Promise<TicketComment>;
  bulkUpdateTicketStatus: (ticketIds: string[], status: TicketStatus) => Promise<void>;
  createOrder: (input: NewOrderInput) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  getOrderById: (orderId: string | null) => Order | undefined;
  /** Re-fetches tickets and orders, e.g. after a failed initial load. */
  reload: () => Promise<void>;
}

const AppDataContext = createContext<AppDataValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Each load gets a sequence number; only the latest one may write state.
  // This replaces the per-effect "cancelled" flag so that a manual retry
  // and an unmount both invalidate any request still in flight.
  const latestLoad = useRef(0);

  const reload = useCallback(async () => {
    const loadId = ++latestLoad.current;
    setIsLoading(true);
    setError(null);
    try {
      // Independent resources are fetched together, not one after the
      // other -- there's no reason the ticket list should wait on the
      // order list to resolve first.
      const [fetchedOrders, fetchedTickets] = await Promise.all([
        getApi().fetchOrders(),
        getApi().fetchTickets(),
      ]);
      if (loadId === latestLoad.current) {
        setOrders(fetchedOrders);
        setTickets(fetchedTickets);
      }
    } catch (err) {
      if (loadId === latestLoad.current) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      }
    } finally {
      if (loadId === latestLoad.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const loads = latestLoad;
    return () => {
      // Invalidate whatever is still in flight.
      loads.current += 1;
    };
  }, [reload]);

  const createTicket = useCallback(async (input: NewTicketInput) => {
    const created = await getApi().createTicket(input);
    setTickets((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateTicketStatus = useCallback(async (ticketId: string, status: TicketStatus) => {
    const updated = await getApi().updateTicketStatus(ticketId, status);
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
  }, []);

  const updateTicket = useCallback(async (ticketId: string, patch: TicketPatch) => {
    const updated = await getApi().updateTicket(ticketId, patch);
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
  }, []);

  const deleteTicket = useCallback(async (ticketId: string) => {
    await getApi().deleteTicket(ticketId);
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
  }, []);

  const fetchComments = useCallback((ticketId: string) => getApi().fetchComments(ticketId), []);
  const fetchEvents = useCallback((ticketId: string) => getApi().fetchEvents(ticketId), []);

  const addComment = useCallback(async (ticketId: string, body: string) => {
    const comment = await getApi().addComment(ticketId, body);
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, updatedAt: comment.createdAt } : t))
    );
    return comment;
  }, []);

  const bulkUpdateTicketStatusFn = useCallback(
    async (ticketIds: string[], status: TicketStatus) => {
      const updated = await getApi().bulkUpdateTicketStatus(ticketIds, status);
      const updatedById = new Map(updated.map((t) => [t.id, t]));
      setTickets((prev) => prev.map((t) => updatedById.get(t.id) ?? t));
    },
    []
  );

  const createOrder = useCallback(async (input: NewOrderInput) => {
    const created = await getApi().createOrder(input);
    setOrders((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const updated = await getApi().updateOrderStatus(orderId, status);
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
      updateTicket,
      fetchComments,
      fetchEvents,
      addComment,
      deleteTicket,
      bulkUpdateTicketStatus: bulkUpdateTicketStatusFn,
      createOrder,
      updateOrderStatus,
      getOrderById,
      reload,
    }),
    [
      tickets,
      orders,
      isLoading,
      error,
      createTicket,
      updateTicketStatus,
      updateTicket,
      fetchComments,
      fetchEvents,
      addComment,
      deleteTicket,
      bulkUpdateTicketStatusFn,
      createOrder,
      updateOrderStatus,
      getOrderById,
      reload,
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
