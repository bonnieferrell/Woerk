import { describe, expect, it } from "vitest";
import { createHttpApi, type HttpApiOptions } from "./httpApi";
import { ApiError, AuthenticationError, NotFoundError, ValidationError } from "./errors";

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

type Reply = { status: number; body?: unknown } | "network-error";

/** A fake fetch that records requests and answers from a queue of replies. */
function fakeServer(replies: Reply[]) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: String(init.method),
      headers: init.headers as Record<string, string>,
      body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
    });
    const reply = replies.shift();
    if (reply === undefined) throw new Error(`Unexpected request to ${url}`);
    if (reply === "network-error") throw new TypeError("Failed to fetch");
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      json: async () => {
        if (reply.body === undefined) throw new SyntaxError("No body");
        return reply.body;
      },
    } as unknown as Response;
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

function client(replies: Reply[], options: Partial<HttpApiOptions> = {}) {
  const server = fakeServer(replies);
  const unauthorized: number[] = [];
  const api = createHttpApi({
    baseUrl: "http://api.example/",
    getToken: () => "tok",
    onUnauthorized: () => unauthorized.push(1),
    fetchFn: server.fetchFn,
    ...options,
  });
  return { api, calls: server.calls, unauthorized };
}

const ticket = { id: "TCK-1", subject: "s" };

describe("createHttpApi", () => {
  it("sends the bearer token and JSON, and unwraps the response", async () => {
    const { api, calls } = client([{ status: 201, body: { ticket } }]);
    const created = await api.createTicket({
      subject: "s",
      description: "d",
      status: "open",
      priority: "low",
      assignee: null,
      linkedOrderId: null,
    });
    expect(created).toEqual(ticket);
    expect(calls[0].url).toBe("http://api.example/api/tickets");
    expect(calls[0].method).toBe("POST");
    expect(calls[0].headers.Authorization).toBe("Bearer tok");
    expect(calls[0].headers["Content-Type"]).toBe("application/json");
    expect((calls[0].body as { subject: string }).subject).toBe("s");
  });

  it("omits the Authorization header when signed out", async () => {
    const { api, calls } = client([{ status: 200, body: { comments: [] } }], {
      getToken: () => null,
    });
    await api.fetchComments("TCK-1");
    expect(calls[0].headers.Authorization).toBeUndefined();
    expect(calls[0].body).toBeUndefined();
  });

  it("follows pagination until every page is loaded", async () => {
    const { api, calls } = client([
      { status: 200, body: { items: [{ id: "TCK-2" }], page: 1, pageCount: 2 } },
      { status: 200, body: { items: [{ id: "TCK-1" }], page: 2, pageCount: 2 } },
    ]);
    const tickets = await api.fetchTickets();
    expect(tickets.map((t) => t.id)).toEqual(["TCK-2", "TCK-1"]);
    expect(calls.map((c) => c.url)).toEqual([
      "http://api.example/api/tickets?sort=-updatedAt&page=1&pageSize=100",
      "http://api.example/api/tickets?sort=-updatedAt&page=2&pageSize=100",
    ]);
  });

  it("encodes ids in paths and uses the right verbs", async () => {
    const { api, calls } = client([
      { status: 200, body: { ticket } },
      { status: 200, body: { tickets: [ticket] } },
      { status: 200, body: { order: { id: "ORD-1" } } },
      { status: 201, body: { comment: { id: 1 } } },
      { status: 200, body: { events: [] } },
    ]);
    await api.updateTicket("TCK/1", { priority: "high" });
    await api.bulkUpdateTicketStatus(["TCK-1"], "closed");
    await api.updateOrderStatus("ORD-1", "shipped");
    await api.addComment("TCK-1", "hi");
    await api.fetchEvents("TCK-1");
    expect(calls.map((c) => `${c.method} ${c.url.replace("http://api.example", "")}`)).toEqual([
      "PATCH /api/tickets/TCK%2F1",
      "POST /api/tickets/bulk-status",
      "PATCH /api/orders/ORD-1",
      "POST /api/tickets/TCK-1/comments",
      "GET /api/tickets/TCK-1/events",
    ]);
    expect(calls[1].body).toEqual({ ids: ["TCK-1"], status: "closed" });
  });

  it("maps 400 and 404 to the same errors the local store throws", async () => {
    const { api } = client([
      { status: 400, body: { error: { code: "validation_error", message: "subject: too long" } } },
      { status: 404, body: { error: { code: "not_found", message: "Ticket TCK-9 not found." } } },
    ]);
    await expect(api.updateTicket("TCK-1", { status: "open" })).rejects.toBeInstanceOf(
      ValidationError
    );
    const missing = await api.fetchEvents("TCK-9").catch((e: unknown) => e);
    expect(missing).toBeInstanceOf(NotFoundError);
    expect((missing as Error).message).toBe("Ticket TCK-9 not found.");
  });

  it("treats a 401 as an ended session, except on the login form", async () => {
    const { api, unauthorized } = client([
      { status: 401, body: { error: { message: "Your session has expired." } } },
      { status: 401, body: { error: { message: "Incorrect email or password." } } },
    ]);
    await expect(api.fetchComments("TCK-1")).rejects.toBeInstanceOf(AuthenticationError);
    expect(unauthorized).toHaveLength(1);
    await expect(api.login("a@example.com", "x")).rejects.toThrow("Incorrect email or password.");
    expect(unauthorized).toHaveLength(1);
  });

  it("reports other failures with their status and code", async () => {
    const { api } = client([
      { status: 429, body: { error: { code: "too_many_requests", message: "Slow down" } } },
      { status: 500 },
    ]);
    const tooMany = await api.me().catch((e: unknown) => e);
    expect(tooMany).toBeInstanceOf(ApiError);
    expect((tooMany as ApiError).status).toBe(429);
    expect((tooMany as ApiError).code).toBe("too_many_requests");
    await expect(api.me()).rejects.toThrow("Request failed (500).");
  });

  it("turns a network failure into a readable error", async () => {
    const { api } = client(["network-error"]);
    await expect(api.fetchOrders()).rejects.toThrow("Could not reach the server");
  });

  it("works with a same-origin base URL", async () => {
    const { api, calls } = client([{ status: 200, body: { user: { id: 1 } } }], {
      baseUrl: "/",
    });
    await api.me();
    expect(calls[0].url).toBe("/api/auth/me");
  });

  it("lists and creates users", async () => {
    const ana = { id: 1, email: "ana@example.com", name: "Ana", role: "agent" };
    const { api, calls } = client([
      { status: 200, body: { users: [ana] } },
      { status: 201, body: { user: ana } },
      {
        status: 409,
        body: { error: { code: "conflict", message: "A user with that email already exists." } },
      },
    ]);
    expect(await api.listUsers()).toEqual([ana]);
    const input = {
      email: "ana@example.com",
      name: "Ana",
      password: "long-enough-pw",
      role: "agent" as const,
    };
    expect(await api.createUser(input)).toEqual(ana);
    expect(calls[1].body).toEqual(input);
    const conflict = await api.createUser(input).catch((e: unknown) => e);
    expect((conflict as ApiError).status).toBe(409);
  });

  it("changes the password and returns the fresh session", async () => {
    const session = { token: "new", user: { id: 1 } };
    const { api, calls } = client([{ status: 200, body: session }]);
    expect(await api.changePassword("old-password-1", "new-password-1")).toEqual(session);
    expect(calls[0].url).toBe("http://api.example/api/auth/password");
    expect(calls[0].body).toEqual({
      currentPassword: "old-password-1",
      newPassword: "new-password-1",
    });
  });

  it("updates and deletes users", async () => {
    const { api, calls } = client([
      { status: 200, body: { user: { id: 2, role: "admin" } } },
      { status: 204 },
    ]);
    expect((await api.updateUser(2, { role: "admin" })).role).toBe("admin");
    await api.deleteUser(2);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      "PATCH http://api.example/api/users/2",
      "DELETE http://api.example/api/users/2",
    ]);
  });

  it("deletes a ticket", async () => {
    const { api, calls } = client([{ status: 204 }]);
    await api.deleteTicket("TCK-1");
    expect(`${calls[0].method} ${calls[0].url}`).toBe(
      "DELETE http://api.example/api/tickets/TCK-1"
    );
  });
});
