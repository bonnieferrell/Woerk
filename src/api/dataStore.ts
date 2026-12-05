import { generateMockOrders, generateMockTickets } from "../data/mockData";
import type {
  NewOrderInput,
  NewTicketInput,
  Order,
  OrderStatus,
  Ticket,
  TicketStatus,
} from "../types";

// A small in-memory "backend". Self-contained on purpose: no network calls,
// no external services, so tests never need credentials or fixtures beyond
// this module. Every function returns a Promise to keep call sites honest
// about the fact that a real backend would be asynchronous.

let orders: Order[] = generateMockOrders(24);
let tickets: Ticket[] = generateMockTickets(40, orders);

// Ids are allocated from a monotonically increasing sequence that starts
// above the highest id already present. Deriving them from the current list
// length plus a random offset (as before) could hand out an id that already
// existed, which made React keys collide and status updates hit two records.
function nextSequenceAfter(ids: string[], floor: number): number {
  return (
    ids.reduce((max, id) => {
      const n = Number(id.slice(id.lastIndexOf("-") + 1));
      return Number.isInteger(n) && n > max ? n : max;
    }, floor - 1) + 1
  );
}

let nextOrderNumber = 0;
let nextTicketNumber = 0;

function resetIdSequences(): void {
  nextOrderNumber = nextSequenceAfter(
    orders.map((o) => o.id),
    1000
  );
  nextTicketNumber = nextSequenceAfter(
    tickets.map((t) => t.id),
    2000
  );
}

resetIdSequences();

const LATENCY_MS = 10;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), LATENCY_MS));
}

// A real API serialises its responses, so callers can never reach into the
// server's state. Copy on the way in and out to give the same guarantee.
function cloneTicket(ticket: Ticket): Ticket {
  return { ...ticket };
}

function cloneOrder(order: Order): Order {
  return { ...order, items: order.items.map((item) => ({ ...item })) };
}

export async function fetchOrders(): Promise<Order[]> {
  return delay(orders.map(cloneOrder));
}

export async function fetchTickets(): Promise<Ticket[]> {
  return delay(tickets.map(cloneTicket));
}

export async function createOrder(input: NewOrderInput): Promise<Order> {
  const order: Order = {
    ...input,
    items: input.items.map((item) => ({ ...item })),
    id: `ORD-${nextOrderNumber++}`,
    createdAt: new Date().toISOString(),
  };
  orders = [order, ...orders];
  return delay(cloneOrder(order));
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) {
    throw new Error(`Order ${orderId} not found`);
  }
  const updated = { ...existing, status };
  orders = orders.map((o) => (o.id === orderId ? updated : o));
  return delay(cloneOrder(updated));
}

export async function createTicket(input: NewTicketInput): Promise<Ticket> {
  const now = new Date().toISOString();
  const ticket: Ticket = {
    ...input,
    id: `TCK-${nextTicketNumber++}`,
    createdAt: now,
    updatedAt: now,
  };
  tickets = [ticket, ...tickets];
  return delay(cloneTicket(ticket));
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
  const existing = tickets.find((t) => t.id === ticketId);
  if (!existing) {
    throw new Error(`Ticket ${ticketId} not found`);
  }
  const updated = { ...existing, status, updatedAt: new Date().toISOString() };
  tickets = tickets.map((t) => (t.id === ticketId ? updated : t));
  return delay(cloneTicket(updated));
}

export async function bulkUpdateTicketStatus(
  ticketIds: string[],
  status: TicketStatus
): Promise<Ticket[]> {
  const idSet = new Set(ticketIds);
  const now = new Date().toISOString();
  tickets = tickets.map((t) => (idSet.has(t.id) ? { ...t, status, updatedAt: now } : t));
  return delay(tickets.filter((t) => idSet.has(t.id)).map(cloneTicket));
}

// Exposed for tests only, to reset module-level state between test files.
export function __resetStoreForTests(orderCount = 24, ticketCount = 40): void {
  orders = generateMockOrders(orderCount);
  tickets = generateMockTickets(ticketCount, orders);
  resetIdSequences();
}
