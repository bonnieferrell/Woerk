export type TicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "closed";
export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type Priority = "low" | "medium" | "high" | "urgent";

export interface OrderItem {
  sku: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
  items: OrderItem[];
}

export interface Ticket {
  id: string;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
  assignee: string | null;
  linkedOrderId: string | null;
}

/** Fields a client supplies when creating a ticket; the store assigns the rest. */
export type NewTicketInput = Omit<Ticket, "id" | "createdAt" | "updatedAt">;

/**
 * Fields a client supplies when creating an order. The store assigns the id
 * and timestamp and computes the total from the items.
 */
export type NewOrderInput = Omit<Order, "id" | "createdAt" | "total">;

/** Fields of a ticket that can be changed after creation (all optional). */
export interface TicketPatch {
  status?: TicketStatus;
  priority?: Priority;
  /** null unassigns the ticket. */
  assignee?: string | null;
}

/** Who did something; null when it was the system or an account since deleted. */
export interface Actor {
  id: number;
  name: string;
}

export interface TicketComment {
  id: number;
  body: string;
  createdAt: string;
  author: Actor | null;
}

export type TicketEventKind =
  | "created"
  | "status_changed"
  | "priority_changed"
  | "assignee_changed"
  | "commented";

/** One entry in a ticket's append-only history. */
export interface TicketEvent {
  id: number;
  kind: TicketEventKind;
  from: string | null;
  to: string | null;
  createdAt: string;
  actor: Actor | null;
}

export type Role = "agent" | "admin";

export interface CurrentUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

export const TICKET_STATUSES: TicketStatus[] = [
  "open",
  "in_progress",
  "waiting",
  "resolved",
  "closed",
];

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const PRIORITIES: Priority[] = ["low", "medium", "high", "urgent"];
