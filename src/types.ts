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
