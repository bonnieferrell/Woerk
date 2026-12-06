import { generateMockOrders, generateMockTickets } from "../data/mockData";
import type {
  Actor,
  NewOrderInput,
  NewTicketInput,
  Order,
  OrderStatus,
  Ticket,
  TicketComment,
  TicketEvent,
  TicketEventKind,
  TicketPatch,
  TicketStatus,
} from "../types";
import {
  isOrderStatus,
  isTicketStatus,
  validateComment,
  validateNewOrder,
  validateNewTicket,
  validateTicketPatch,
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

// Comments and the per-ticket history (an append-only event log), mirroring
// the server's ticket_comments and ticket_events tables.
let comments: TicketComment[] = [];
let events: TicketEvent[] = [];
let nextCommentId = 1;
let nextEventId = 1;
// Which ticket each comment and event belongs to (kept out of the public shapes,
// which match the API's JSON).
let commentTicketIds = new Map<number, string>();
let eventTicketIds = new Map<number, string>();

/**
 * The in-memory store has no sign-in, so actions taken in the browser are
 * attributed to a single local user. Seeded history has no actor.
 */
export const LOCAL_ACTOR: Actor = { id: 0, name: "You" };

function recordEvent(
  ticketId: string,
  kind: TicketEventKind,
  from: string | null,
  to: string | null,
  createdAt: string,
  actor: Actor | null
): void {
  const id = nextEventId++;
  events.push({ id, kind, from, to, createdAt, actor });
  eventTicketIds.set(id, ticketId);
}

function seedHistory(): void {
  comments = [];
  events = [];
  eventTicketIds = new Map();
  commentTicketIds = new Map();
  nextCommentId = 1;
  nextEventId = 1;
  for (const ticket of tickets) {
    recordEvent(ticket.id, "created", null, "open", ticket.createdAt, null);
    if (ticket.status !== "open") {
      recordEvent(ticket.id, "status_changed", "open", ticket.status, ticket.updatedAt, null);
    }
  }
}

seedHistory();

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
  recordEvent(ticket.id, "created", null, ticket.status, now, LOCAL_ACTOR);
  return delay(cloneTicket(ticket));
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
  if (!isTicketStatus(status)) {
    throwIfFailureInjected();
    throw new ValidationError(`"${status}" is not a ticket status.`);
  }
  return updateTicket(ticketId, { status });
}

const PATCH_EVENTS: Record<keyof TicketPatch, TicketEventKind> = {
  status: "status_changed",
  priority: "priority_changed",
  assignee: "assignee_changed",
};

/**
 * Changes any of status, priority and assignee. Fields left out are kept;
 * values equal to the current ones change nothing and record no history.
 */
export async function updateTicket(ticketId: string, patch: TicketPatch): Promise<Ticket> {
  throwIfFailureInjected();
  const normalised: TicketPatch = { ...patch };
  if (normalised.assignee !== undefined) {
    normalised.assignee = normalised.assignee?.trim() || null;
  }
  const problem = validateTicketPatch(normalised);
  if (problem) throw new ValidationError(problem);
  const existing = tickets.find((t) => t.id === ticketId);
  if (!existing) {
    throw new NotFoundError(`Ticket ${ticketId} not found`);
  }

  const changed = (Object.keys(normalised) as Array<keyof TicketPatch>).filter(
    (key) => normalised[key] !== undefined && normalised[key] !== existing[key]
  );
  if (changed.length === 0) return delay(cloneTicket(existing));

  const now = new Date().toISOString();
  const updated: Ticket = { ...existing, ...normalised, updatedAt: now };
  tickets = tickets.map((t) => (t.id === ticketId ? updated : t));
  for (const key of changed) {
    recordEvent(ticketId, PATCH_EVENTS[key], existing[key], updated[key], now, LOCAL_ACTOR);
  }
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
  tickets = tickets.map((t) => {
    if (!idSet.has(t.id) || t.status === status) return t;
    recordEvent(t.id, "status_changed", t.status, status, now, LOCAL_ACTOR);
    return { ...t, status, updatedAt: now };
  });
  return delay(tickets.filter((t) => idSet.has(t.id)).map(cloneTicket));
}

export async function deleteTicket(ticketId: string): Promise<void> {
  throwIfFailureInjected();
  requireTicket(ticketId);
  tickets = tickets.filter((t) => t.id !== ticketId);
  // Comments and history go with the ticket, as with ON DELETE CASCADE on the server.
  comments = comments.filter((c) => commentTicketIds.get(c.id) !== ticketId);
  events = events.filter((e) => eventTicketIds.get(e.id) !== ticketId);
  await delay(undefined);
}

function requireTicket(ticketId: string): Ticket {
  const ticket = tickets.find((t) => t.id === ticketId);
  if (!ticket) throw new NotFoundError(`Ticket ${ticketId} not found`);
  return ticket;
}

/** Comments on a ticket, oldest first. */
export async function fetchComments(ticketId: string): Promise<TicketComment[]> {
  throwIfFailureInjected();
  requireTicket(ticketId);
  return delay(
    comments
      .filter((c) => commentTicketIds.get(c.id) === ticketId)
      .map((c) => ({ ...c, author: c.author && { ...c.author } }))
  );
}

/** Adds a comment, bumps the ticket's updatedAt and records it in the history. */
export async function addComment(ticketId: string, body: string): Promise<TicketComment> {
  throwIfFailureInjected();
  const problem = validateComment(body);
  if (problem) throw new ValidationError(problem);
  requireTicket(ticketId);
  const now = new Date().toISOString();
  const comment: TicketComment = {
    id: nextCommentId++,
    body: body.trim(),
    createdAt: now,
    author: { ...LOCAL_ACTOR },
  };
  comments.push(comment);
  commentTicketIds.set(comment.id, ticketId);
  tickets = tickets.map((t) => (t.id === ticketId ? { ...t, updatedAt: now } : t));
  recordEvent(ticketId, "commented", null, null, now, LOCAL_ACTOR);
  return delay({ ...comment, author: { ...LOCAL_ACTOR } });
}

/** A ticket's history, oldest first. */
export async function fetchEvents(ticketId: string): Promise<TicketEvent[]> {
  throwIfFailureInjected();
  requireTicket(ticketId);
  return delay(
    events
      .filter((e) => eventTicketIds.get(e.id) === ticketId)
      .map((e) => ({ ...e, actor: e.actor && { ...e.actor } }))
  );
}

// Exposed for tests only, to reset module-level state between test files.
export function __resetStoreForTests(orderCount = 24, ticketCount = 40): void {
  orders = generateMockOrders(orderCount);
  tickets = generateMockTickets(ticketCount, orders);
  resetIdSequences();
  seedHistory();
  injectedFailure = null;
}

// Exposed for tests only: the next `times` store calls reject with this
// message before doing anything, then behaviour returns to normal.
export function __failNextRequestForTests(message = "Simulated network failure", times = 1): void {
  injectedFailure = { message, remaining: times };
}
