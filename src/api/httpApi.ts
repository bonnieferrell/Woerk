import type {
  CurrentUser,
  Role,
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
import { ApiError, AuthenticationError, NotFoundError, ValidationError } from "./errors";
import type { OpsDeskApi } from "./types";

export interface HttpApiOptions {
  /** Where the API lives, e.g. "http://localhost:5000" or "/" for the same origin. */
  baseUrl: string;
  /** The current bearer token, if signed in. */
  getToken: () => string | null;
  /** Called when the server rejects the token (expired or revoked session). */
  onUnauthorized?: () => void;
  /** Injectable for tests. */
  fetchFn?: typeof fetch;
}

export interface NewUserInput {
  email: string;
  name: string;
  password: string;
  role: Role;
}

export interface HttpApi extends OpsDeskApi {
  login(email: string, password: string): Promise<{ token: string; user: CurrentUser }>;
  me(): Promise<CurrentUser>;
  /** Returns a fresh session; tokens issued before the change stop working. */
  changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ token: string; user: CurrentUser }>;
  /** Everyone who can sign in. */
  listUsers(): Promise<CurrentUser[]>;
  /** Admins only (the server answers 403 otherwise). */
  createUser(input: NewUserInput): Promise<CurrentUser>;
  /** Admins only. The server refuses to demote the last admin (409). */
  updateUser(userId: number, changes: { name?: string; role?: Role }): Promise<CurrentUser>;
  /** Admins only. Cannot remove yourself or the last admin (409). */
  deleteUser(userId: number): Promise<void>;
}

interface ErrorBody {
  error?: { code?: string; message?: string };
}

interface PageBody<T> {
  items: T[];
  page: number;
  pageCount: number;
}

const PAGE_SIZE = 100;
const NETWORK_ERROR = "Could not reach the server. Check your connection and try again.";

/** HTTP client for the OpsDesk Flask API (server/), implementing OpsDeskApi. */
export function createHttpApi(options: HttpApiOptions): HttpApi {
  const base = options.baseUrl.replace(/\/+$/, "");
  const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = options.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchFn(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(NETWORK_ERROR, 0, "network_error");
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (response.ok) return payload as T;

    const error = (payload as ErrorBody | null)?.error;
    const message = error?.message || `Request failed (${response.status}).`;
    const code = error?.code || "error";
    switch (response.status) {
      case 400:
        throw new ValidationError(message);
      case 401:
        // A wrong password on the login form is not an expired session.
        if (path !== "/api/auth/login") options.onUnauthorized?.();
        throw new AuthenticationError(message);
      case 404:
        throw new NotFoundError(message);
      default:
        throw new ApiError(message, response.status, code);
    }
  }

  /** Fetches every page of a list endpoint. */
  async function fetchAll<T>(path: string): Promise<T[]> {
    const items: T[] = [];
    for (let page = 1; ; page++) {
      const separator = path.includes("?") ? "&" : "?";
      const body = await request<PageBody<T>>(
        "GET",
        `${path}${separator}page=${page}&pageSize=${PAGE_SIZE}`
      );
      items.push(...body.items);
      if (page >= body.pageCount || body.items.length === 0) return items;
    }
  }

  const id = encodeURIComponent;

  return {
    async login(email, password) {
      return request("POST", "/api/auth/login", { email, password });
    },
    async me() {
      return (await request<{ user: CurrentUser }>("GET", "/api/auth/me")).user;
    },
    async changePassword(currentPassword, newPassword) {
      return request("POST", "/api/auth/password", { currentPassword, newPassword });
    },
    async listUsers() {
      return (await request<{ users: CurrentUser[] }>("GET", "/api/users")).users;
    },
    async createUser(input: NewUserInput) {
      return (await request<{ user: CurrentUser }>("POST", "/api/users", input)).user;
    },
    async updateUser(userId, changes) {
      return (await request<{ user: CurrentUser }>("PATCH", `/api/users/${userId}`, changes)).user;
    },
    async deleteUser(userId) {
      await request<null>("DELETE", `/api/users/${userId}`);
    },
    fetchTickets: () => fetchAll<Ticket>("/api/tickets?sort=-updatedAt"),
    fetchOrders: () => fetchAll<Order>("/api/orders"),
    async createTicket(input: NewTicketInput) {
      return (await request<{ ticket: Ticket }>("POST", "/api/tickets", input)).ticket;
    },
    async updateTicket(ticketId: string, patch: TicketPatch) {
      const path = `/api/tickets/${id(ticketId)}`;
      return (await request<{ ticket: Ticket }>("PATCH", path, patch)).ticket;
    },
    async updateTicketStatus(ticketId: string, status: TicketStatus) {
      const path = `/api/tickets/${id(ticketId)}`;
      return (await request<{ ticket: Ticket }>("PATCH", path, { status })).ticket;
    },
    async bulkUpdateTicketStatus(ticketIds: string[], status: TicketStatus) {
      const body = { ids: ticketIds, status };
      return (await request<{ tickets: Ticket[] }>("POST", "/api/tickets/bulk-status", body))
        .tickets;
    },
    async deleteTicket(ticketId: string) {
      await request<null>("DELETE", `/api/tickets/${id(ticketId)}`);
    },
    async createOrder(input: NewOrderInput) {
      return (await request<{ order: Order }>("POST", "/api/orders", input)).order;
    },
    async updateOrderStatus(orderId: string, status: OrderStatus) {
      const path = `/api/orders/${id(orderId)}`;
      return (await request<{ order: Order }>("PATCH", path, { status })).order;
    },
    async fetchComments(ticketId: string) {
      const path = `/api/tickets/${id(ticketId)}/comments`;
      return (await request<{ comments: TicketComment[] }>("GET", path)).comments;
    },
    async addComment(ticketId: string, body: string) {
      const path = `/api/tickets/${id(ticketId)}/comments`;
      return (await request<{ comment: TicketComment }>("POST", path, { body })).comment;
    },
    async fetchEvents(ticketId: string) {
      const path = `/api/tickets/${id(ticketId)}/events`;
      return (await request<{ events: TicketEvent[] }>("GET", path)).events;
    },
  };
}
