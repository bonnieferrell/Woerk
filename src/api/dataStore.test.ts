import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetStoreForTests,
  bulkUpdateTicketStatus,
  createOrder,
  createTicket,
  fetchOrders,
  fetchTickets,
  updateOrderStatus,
  updateTicketStatus,
} from "./dataStore";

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
      total: 42,
      items: [{ sku: "SKU-X", name: "Widget", quantity: 1, price: 42 }],
    });
    expect(order.id).toMatch(/^ORD-/);

    const updated = await updateOrderStatus(order.id, "shipped");
    expect(updated.status).toBe("shipped");
  });

  it("never reuses an id when many tickets and orders are created", async () => {
    const ticketIds = new Set((await fetchTickets()).map((t) => t.id));
    const orderIds = new Set((await fetchOrders()).map((o) => o.id));

    for (let i = 0; i < 300; i++) {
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
        total: 1,
        items: [{ sku: `SKU-${i}`, name: "Widget", quantity: 1, price: 1 }],
      });
      expect(orderIds.has(order.id)).toBe(false);
      orderIds.add(order.id);
    }
  });
});
