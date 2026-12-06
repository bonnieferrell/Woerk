import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OrderDetailPanel } from "./OrderDetailPanel";
import type { Order } from "../types";

const order: Order = {
  id: "ORD-1",
  customerName: "Ada Test",
  customerEmail: "ada@example.com",
  status: "processing",
  total: 55.5,
  createdAt: "2026-06-01T12:00:00.000Z",
  items: [
    { sku: "SKU-1", name: "Wireless Mouse", quantity: 2, price: 18.5 },
    // A repeated SKU must still render as its own line.
    { sku: "SKU-1", name: "Wireless Mouse", quantity: 1, price: 18.5 },
  ],
};

describe("OrderDetailPanel", () => {
  it("prompts for a selection when no order is open", () => {
    render(<OrderDetailPanel order={null} onStatusChange={vi.fn()} />);
    expect(screen.getByText("Select an order to see its details.")).toBeInTheDocument();
  });

  it("lists every line with its unit price, and the total", () => {
    render(<OrderDetailPanel order={order} onStatusChange={vi.fn()} />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("2 × Wireless Mouse at $18.50 each");
    expect(screen.getByText(/Total: \$55\.50/)).toBeInTheDocument();
  });

  it("reports status changes for the open order", async () => {
    const onStatusChange = vi.fn();
    render(<OrderDetailPanel order={order} onStatusChange={onStatusChange} />);
    await userEvent
      .setup()
      .selectOptions(
        screen.getByLabelText("Status", { selector: "#order-status-select" }),
        "shipped"
      );
    expect(onStatusChange).toHaveBeenCalledWith("ORD-1", "shipped");
  });

  it("lists linked support tickets, or says there are none", () => {
    const { rerender } = render(<OrderDetailPanel order={order} onStatusChange={vi.fn()} />);
    expect(screen.getByText("No tickets mention this order.")).toBeInTheDocument();
    rerender(
      <OrderDetailPanel
        order={order}
        onStatusChange={vi.fn()}
        linkedTickets={[
          {
            id: "TCK-5",
            subject: "Mouse arrived broken",
            description: "",
            status: "waiting",
            priority: "high",
            createdAt: order.createdAt,
            updatedAt: order.createdAt,
            assignee: null,
            linkedOrderId: order.id,
          },
        ]}
      />
    );
    const section = screen.getByRole("region", { name: "Support tickets" });
    expect(section).toHaveTextContent("TCK-5 Mouse arrived broken");
    expect(section).toHaveTextContent("Waiting on customer");
  });
});
