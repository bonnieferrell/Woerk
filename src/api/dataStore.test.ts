import { beforeEach, describe, expect, it } from "vitest";
import {
  __failNextRequestForTests,
  __resetStoreForTests,
  addComment,
  deleteTicket,
  fetchComments,
  fetchEvents,
  updateTicket,
  bulkUpdateTicketStatus,
  createOrder,
  createTicket,
  fetchOrders,
  fetchTickets,
  updateOrderStatus,
  updateTicketStatus,
} from "./dataStore";
import { NotFoundError, ValidationError } from "./errors";
import type { NewOrderInput, NewTicketInput, TicketStatus } from "../types";

const newTicket: NewTicketInput = {
  subject: "New issue",
  description: "desc",
  status: "open",
  priority: "low",
  assignee: null,
  linkedOrderId: null,
};

const newOrder: NewOrderInput = {
  customerName: "Test Customer",
  customerEmail: "test@example.com",
  status: "pending",
  items: [{ sku: "SKU-X", name: "Widget", quantity: 1, price: 42 }],
};

describe("dataStore", () => {
  beforeEach(() => {
    __resetStoreForTests(3, 5);
  });

  it("fetches the expected number of orders and tickets", async () => {
    const orders = await fetchOrders();
    const tickets = await fetchTickets();
    expect(orders).toHaveLength(3);
    expect(tickets).toHaveLength(5);
  });

  it("creates a ticket with a fresh id and timestamps", async () => {
    const ticket = await createTicket({
      subject: "New issue",
      description: "desc",
      status: "open",
      priority: "low",
      assignee: null,
      linkedOrderId: null,
    });

    expect(ticket.id).toMatch(/^TCK-/);
    expect(ticket.createdAt).toBeTruthy();
    expect(ticket.updatedAt).toBeTruthy();

    const all = await fetchTickets();
    expect(all.some((t) => t.id === ticket.id)).toBe(true);
  });

  it("updates a single ticket's status without affecting others", async () => {
    const before = await fetchTickets();
    const target = before[0];
    const other = before[1];

    const updated = await updateTicketStatus(target.id, "resolved");
    expect(updated.status).toBe("resolved");

    const after = await fetchTickets();
    const untouched = after.find((t) => t.id === other.id);
    expect(untouched?.status).toBe(other.status);
  });

  it("bulk updates only the requested tickets", async () => {
    const before = await fetchTickets();
    const targetIds = [before[0].id, before[1].id];

    await bulkUpdateTicketStatus(targetIds, "closed");

    const after = await fetchTickets();
    expect(after.find((t) => t.id === targetIds[0])?.status).toBe("closed");
    expect(after.find((t) => t.id === targetIds[1])?.status).toBe("closed");
    expect(after.find((t) => t.id === before[2].id)?.status).toBe(before[2].status);
  });

  it("throws when updating a ticket that does not exist", async () => {
    await expect(updateTicketStatus("TCK-does-not-exist", "closed")).rejects.toThrow();
  });

  it("creates and updates orders", async () => {
    const order = await createOrder({
      customerName: "Test Customer",
      customerEmail: "test@example.com",
      status: "pending",
      items: [{ sku: "SKU-X", name: "Widget", quantity: 1, price: 42 }],
    });
    expect(order.id).toMatch(/^ORD-/);

    const updated = await updateOrderStatus(order.id, "shipped");
    expect(updated.status).toBe("shipped");
  });

  // Each store call waits about 10 ms, so keep the loop modest and allow it
  // a generous timeout on slow CI runners.
  it("never reuses an id when many tickets and orders are created", async () => {
    const ticketIds = new Set((await fetchTickets()).map((t) => t.id));
    const orderIds = new Set((await fetchOrders()).map((o) => o.id));

    for (let i = 0; i < 100; i++) {
      const ticket = await createTicket({
        subject: `Issue ${i}`,
        description: "desc",
        status: "open",
        priority: "low",
        assignee: null,
        linkedOrderId: null,
      });
      expect(ticketIds.has(ticket.id)).toBe(false);
      ticketIds.add(ticket.id);

      const order = await createOrder({
        customerName: `Customer ${i}`,
        customerEmail: `c${i}@example.com`,
        status: "pending",
        items: [{ sku: `SKU-${i}`, name: "Widget", quantity: 1, price: 1 }],
      });
      expect(orderIds.has(order.id)).toBe(false);
      orderIds.add(order.id);
    }
  }, 20_000);

  it("does not let callers mutate store state through returned objects", async () => {
    const [ticket] = await fetchTickets();
    const originalStatus = ticket.status;
    ticket.status = originalStatus === "closed" ? "open" : "closed";
    expect((await fetchTickets())[0].status).toBe(originalStatus);

    const [order] = await fetchOrders();
    const originalQuantity = order.items[0].quantity;
    order.items[0].quantity += 99;
    expect((await fetchOrders())[0].items[0].quantity).toBe(originalQuantity);
  });

  it("does not keep a reference to the caller's input objects", async () => {
    const items = [{ sku: "SKU-X", name: "Widget", quantity: 1, price: 5 }];
    const created = await createOrder({
      customerName: "Test Customer",
      customerEmail: "test@example.com",
      status: "pending",
      items,
    });
    items[0].quantity = 50;
    const stored = (await fetchOrders()).find((o) => o.id === created.id);
    expect(stored?.items[0].quantity).toBe(1);
  });

  describe("input validation", () => {
    it("rejects an invalid ticket with a ValidationError and stores nothing", async () => {
      const before = await fetchTickets();
      await expect(createTicket({ ...newTicket, subject: "  " })).rejects.toBeInstanceOf(
        ValidationError
      );
      expect(await fetchTickets()).toHaveLength(before.length);
    });

    it("rejects a ticket linked to an order that does not exist", async () => {
      await expect(createTicket({ ...newTicket, linkedOrderId: "ORD-404" })).rejects.toBeInstanceOf(
        ValidationError
      );
    });

    it("trims text fields before storing them", async () => {
      const ticket = await createTicket({ ...newTicket, subject: "  Padded  " });
      expect(ticket.subject).toBe("Padded");
    });

    it("rejects an invalid order with a ValidationError", async () => {
      await expect(
        createOrder({ ...newOrder, items: [{ ...newOrder.items[0], quantity: 0.5 }] })
      ).rejects.toBeInstanceOf(ValidationError);
      await expect(createOrder({ ...newOrder, customerEmail: "x" })).rejects.toBeInstanceOf(
        ValidationError
      );
    });

    it("computes the order total from its items instead of trusting the caller", async () => {
      const order = await createOrder({
        ...newOrder,
        items: [
          { sku: "A", name: "A", quantity: 3, price: 29.99 },
          { sku: "B", name: "B", quantity: 1, price: 0.1 },
        ],
      });
      expect(order.total).toBe(90.07);
    });

    it("rejects unknown statuses on update", async () => {
      const [ticket] = await fetchTickets();
      const [order] = await fetchOrders();
      const bogus = "bogus" as TicketStatus;
      await expect(updateTicketStatus(ticket.id, bogus)).rejects.toBeInstanceOf(ValidationError);
      await expect(bulkUpdateTicketStatus([ticket.id], bogus)).rejects.toBeInstanceOf(
        ValidationError
      );
      await expect(updateOrderStatus(order.id, "open" as never)).rejects.toBeInstanceOf(
        ValidationError
      );
    });

    it("reports missing records with a NotFoundError", async () => {
      await expect(updateTicketStatus("TCK-404", "closed")).rejects.toBeInstanceOf(NotFoundError);
      await expect(updateOrderStatus("ORD-404", "shipped")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("applies a bulk update all-or-nothing when an id is unknown", async () => {
      const [first] = await fetchTickets();
      await expect(
        bulkUpdateTicketStatus([first.id, "TCK-404"], first.status === "closed" ? "open" : "closed")
      ).rejects.toBeInstanceOf(NotFoundError);
      expect((await fetchTickets())[0].status).toBe(first.status);
    });
  });

  it("can be made to fail exactly one request for error-path tests", async () => {
    const before = await fetchTickets();
    __failNextRequestForTests("Server unavailable");

    await expect(updateTicketStatus(before[0].id, "closed")).rejects.toThrow("Server unavailable");
    expect((await fetchTickets())[0].status).toBe(before[0].status);
  });

  it("can fail several consecutive requests", async () => {
    __failNextRequestForTests("Down", 2);
    await expect(fetchTickets()).rejects.toThrow("Down");
    await expect(fetchOrders()).rejects.toThrow("Down");
    expect(await fetchTickets()).toHaveLength(5);
  });

  describe("partial ticket updates", () => {
    it("changes only the given fields and bumps updatedAt", async () => {
      const [before] = await fetchTickets();
      const priority = before.priority === "urgent" ? "low" : "urgent";
      const updated = await updateTicket(before.id, { priority, assignee: "  Ana  " });
      expect(updated.priority).toBe(priority);
      expect(updated.assignee).toBe("Ana");
      expect(updated.status).toBe(before.status);
      expect(updated.updatedAt >= before.updatedAt).toBe(true);
    });

    it("unassigns with null or a blank name", async () => {
      const [ticket] = await fetchTickets();
      await updateTicket(ticket.id, { assignee: "Ana" });
      expect((await updateTicket(ticket.id, { assignee: " " })).assignee).toBeNull();
      await updateTicket(ticket.id, { assignee: "Ana" });
      expect((await updateTicket(ticket.id, { assignee: null })).assignee).toBeNull();
    });

    it("treats unchanged values as a no-op", async () => {
      const [ticket] = await fetchTickets();
      const historyBefore = await fetchEvents(ticket.id);
      const same = await updateTicket(ticket.id, { status: ticket.status });
      expect(same.updatedAt).toBe(ticket.updatedAt);
      expect(await fetchEvents(ticket.id)).toHaveLength(historyBefore.length);
    });

    it("rejects empty or invalid patches and unknown tickets", async () => {
      const [ticket] = await fetchTickets();
      await expect(updateTicket(ticket.id, {})).rejects.toBeInstanceOf(ValidationError);
      await expect(updateTicket(ticket.id, { priority: "nope" as never })).rejects.toBeInstanceOf(
        ValidationError
      );
      await expect(updateTicket("TCK-404", { status: "closed" })).rejects.toBeInstanceOf(
        NotFoundError
      );
    });
  });

  describe("history", () => {
    it("starts with a created event for every seeded ticket", async () => {
      for (const ticket of await fetchTickets()) {
        const history = await fetchEvents(ticket.id);
        expect(history[0].kind).toBe("created");
        expect(history[0].actor).toBeNull();
      }
    });

    it("records each change with its before and after values", async () => {
      const created = await createTicket(newTicket);
      await updateTicket(created.id, { status: "in_progress", priority: "high" });
      await bulkUpdateTicketStatus([created.id], "resolved");
      const history = (await fetchEvents(created.id)).map((e) => [e.kind, e.from, e.to]);
      expect(history).toEqual([
        ["created", null, "open"],
        ["status_changed", "open", "in_progress"],
        ["priority_changed", "low", "high"],
        ["status_changed", "in_progress", "resolved"],
      ]);
    });

    it("rejects unknown tickets", async () => {
      await expect(fetchEvents("TCK-404")).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe("comments", () => {
    it("adds trimmed comments in order, bumps updatedAt and records history", async () => {
      const [ticket] = await fetchTickets();
      const first = await addComment(ticket.id, "  Called the courier.  ");
      await addComment(ticket.id, "Refund issued");
      expect(first.body).toBe("Called the courier.");
      expect(first.author?.name).toBe("You");

      const list = await fetchComments(ticket.id);
      expect(list.map((c) => c.body)).toEqual(["Called the courier.", "Refund issued"]);
      const after = (await fetchTickets()).find((t) => t.id === ticket.id);
      expect(after?.updatedAt).toBe(list[1].createdAt);
      const kinds = (await fetchEvents(ticket.id)).map((e) => e.kind);
      expect(kinds.filter((k) => k === "commented")).toHaveLength(2);
    });

    it("keeps comments separate per ticket", async () => {
      const [a, b] = await fetchTickets();
      await addComment(a.id, "for a");
      expect(await fetchComments(b.id)).toEqual([]);
    });

    it("rejects blank comments and unknown tickets", async () => {
      const [ticket] = await fetchTickets();
      await expect(addComment(ticket.id, "   ")).rejects.toBeInstanceOf(ValidationError);
      await expect(addComment("TCK-404", "x")).rejects.toBeInstanceOf(NotFoundError);
      await expect(fetchComments("TCK-404")).rejects.toBeInstanceOf(NotFoundError);
    });

    it("are cleared by a store reset", async () => {
      const [ticket] = await fetchTickets();
      await addComment(ticket.id, "temporary");
      __resetStoreForTests(4, 5);
      expect(await fetchComments(ticket.id)).toEqual([]);
    });
  });

  describe("deleteTicket", () => {
    it("removes the ticket with its comments and history", async () => {
      const [ticket] = await fetchTickets();
      await addComment(ticket.id, "bye");
      await deleteTicket(ticket.id);
      expect((await fetchTickets()).some((t) => t.id === ticket.id)).toBe(false);
      await expect(fetchComments(ticket.id)).rejects.toBeInstanceOf(NotFoundError);
      await expect(fetchEvents(ticket.id)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("rejects unknown tickets and never reuses the id", async () => {
      await expect(deleteTicket("TCK-404")).rejects.toBeInstanceOf(NotFoundError);
      const created = await createTicket(newTicket);
      await deleteTicket(created.id);
      const next = await createTicket(newTicket);
      expect(next.id).not.toBe(created.id);
    });
  });
});
