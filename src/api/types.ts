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

/**
 * Everything the app needs from a backend. Implemented by the in-memory store
 * (./dataStore) and by the HTTP client for the Flask API (./httpApi), so the
 * rest of the app does not know or care which one it is talking to.
 *
 * Implementations reject with ValidationError for bad input and NotFoundError
 * for missing records (./errors), and never return objects they keep using.
 */
export interface OpsDeskApi {
  fetchTickets(): Promise<Ticket[]>;
  fetchOrders(): Promise<Order[]>;
  createTicket(input: NewTicketInput): Promise<Ticket>;
  updateTicket(ticketId: string, patch: TicketPatch): Promise<Ticket>;
  updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket>;
  bulkUpdateTicketStatus(ticketIds: string[], status: TicketStatus): Promise<Ticket[]>;
  /** Removes a ticket with its comments and history (the server allows admins only). */
  deleteTicket(ticketId: string): Promise<void>;
  createOrder(input: NewOrderInput): Promise<Order>;
  updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order>;
  fetchComments(ticketId: string): Promise<TicketComment[]>;
  addComment(ticketId: string, body: string): Promise<TicketComment>;
  fetchEvents(ticketId: string): Promise<TicketEvent[]>;
}
