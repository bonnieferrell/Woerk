import { generateMockOrders, generateMockTickets } from "../data/mockData";
import type {
  NewOrderInput,
  NewTicketInput,
  Order,
  OrderStatus,
  Ticket,
  TicketStatus,
} from "../types";
import {
  isOrderStatus,
  isTicketStatus,
  validateNewOrder,
  validateNewTicket,
} from "../utils/validation";
import { calculateOrderTotal } from "../utils/orderTotals";
import { NotFoundError, ValidationError } from "./errors";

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

// Test-only failure injection: lets tests exercise the UI's error paths
// (a real API can always fail) without mocking modules.
let injectedFailure: { message: string; remaining: number } | null = null;

function throwIfFailureInjected(): void {
  if (injectedFailure !== null) {
    const { message } = injectedFailure;
    injectedFailure.remaining -= 1;
    if (injectedFailure.remaining <= 0) injectedFailure = null;
    throw new Error(message);
  }
}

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
  throwIfFailureInjected();
  return delay(orders.map(cloneOrder));
}

export async function fetchTickets(): Promise<Ticket[]> {
  throwIfFailureInjected();
  return delay(tickets.map(cloneTicket));
}

export async function createOrder(input: NewOrderInput): Promise<Order> {
  throwIfFailureInjected();
  const problem = validateNewOrder(input);
  if (problem) throw new ValidationError(problem);

  const order: Order = {
    ...input,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    items: input.items.map((item) => ({ ...item, name: item.name.trim() })),
    total: calculateOrderTotal(input.items),
    id: `ORD-${nextOrderNumber++}`,
    createdAt: new Date().toISOString(),
  };
  orders = [order, ...orders];
  return delay(cloneOrder(order));
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
  throwIfFailureInjected();
  if (!isOrderStatus(status)) throw new ValidationError(`"${status}" is not an order status.`);
  const existing = orders.find((o) => o.id === orderId);
  if (!existing) {
    throw new NotFoundError(`Order ${orderId} not found`);
  }
  const updated = { ...existing, status };
  orders = orders.map((o) => (o.id === orderId ? updated : o));
  return delay(cloneOrder(updated));
}

export async function createTicket(input: NewTicketInput): Promise<Ticket> {
  throwIfFailureInjected();
  const problem = validateNewTicket(input);
  if (problem) throw new ValidationError(problem);
  if (input.linkedOrderId !== null && !orders.some((o) => o.id === input.linkedOrderId)) {
    throw new ValidationError(`Linked order ${input.linkedOrderId} does not exist.`);
  }

  const now = new Date().toISOString();
  const ticket: Ticket = {
    ...input,
    subject: input.subject.trim(),
    description: input.description.trim(),
    assignee: input.assignee?.trim() || null,
    id: `TCK-${nextTicketNumber++}`,
    createdAt: now,
    updatedAt: now,
  };
  tickets = [ticket, ...tickets];
  return delay(cloneTicket(ticket));
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
  throwIfFailureInjected();
  if (!isTicketStatus(status)) throw new ValidationError(`"${status}" is not a ticket status.`);
  const existing = tickets.find((t) => t.id === ticketId);
  if (!existing) {
    throw new NotFoundError(`Ticket ${ticketId} not found`);
  }
  const updated = { ...existing, status, updatedAt: new Date().toISOString() };
  tickets = tickets.map((t) => (t.id === ticketId ? updated : t));
  return delay(cloneTicket(updated));
}

// All-or-nothing: if any id is unknown, nothing is changed.
export async function bulkUpdateTicketStatus(
  ticketIds: string[],
  status: TicketStatus
): Promise<Ticket[]> {
  throwIfFailureInjected();
  if (!isTicketStatus(status)) throw new ValidationError(`"${status}" is not a ticket status.`);
  const idSet = new Set(ticketIds);
  const knownIds = new Set(tickets.map((t) => t.id));
  const missing = [...idSet].filter((id) => !knownIds.has(id));
  if (missing.length > 0) {
    throw new NotFoundError(`Ticket(s) not found: ${missing.join(", ")}`);
  }
  const now = new Date().toISOString();
  tickets = tickets.map((t) => (idSet.has(t.id) ? { ...t, status, updatedAt: now } : t));
  return delay(tickets.filter((t) => idSet.has(t.id)).map(cloneTicket));
}

// Exposed for tests only, to reset module-level state between test files.
export function __resetStoreForTests(orderCount = 24, ticketCount = 40): void {
  orders = generateMockOrders(orderCount);
  tickets = generateMockTickets(ticketCount, orders);
  resetIdSequences();
  injectedFailure = null;
}

// Exposed for tests only: the next `times` store calls reject with this
// message before doing anything, then behaviour returns to normal.
export function __failNextRequestForTests(message = "Simulated network failure", times = 1): void {
  injectedFailure = { message, remaining: times };
}
