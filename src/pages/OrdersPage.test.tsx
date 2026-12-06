import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { OrdersPage } from "./OrdersPage";
import { renderWithProviders } from "../test/testUtils";
import { __failNextRequestForTests, __resetStoreForTests, fetchTickets } from "../api/dataStore";

describe("OrdersPage", () => {
  beforeEach(() => {
    __resetStoreForTests(4, 6);
  });

  it("opens an order and updates its status", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getAllByRole("row")[1]);
    const select = screen.getByLabelText("Status", { selector: "#order-status-select" });
    const next = (select as HTMLSelectElement).value === "shipped" ? "delivered" : "shipped";
    await user.selectOptions(select, next);

    expect(await screen.findByText(/Order ORD-\d+ marked/)).toBeInTheDocument();
    expect(select).toHaveValue(next);
  });

  it("reports a failed status change with an error toast", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getAllByRole("row")[1]);
    const select = screen.getByLabelText("Status", { selector: "#order-status-select" });
    const before = (select as HTMLSelectElement).value;

    __failNextRequestForTests("Server unavailable");
    await user.selectOptions(select, before === "shipped" ? "delivered" : "shipped");

    expect(
      await screen.findByText(/Could not update order ORD-\d+: Server unavailable/)
    ).toBeInTheDocument();
    expect(select).toHaveValue(before);
  });

  it("searches and filters orders and says how many match", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
    expect(screen.getByText("4 orders")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search orders"), "ORD-1002");
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(2));
    expect(screen.getByText("1 of 4 orders")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Search orders"));
    await user.type(screen.getByLabelText("Search orders"), "no-such-order");
    expect(await screen.findByText("No orders match the current filters.")).toBeInTheDocument();
  });

  it("lists the support tickets linked to the open order", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const tickets = await fetchTickets();
    const linked = tickets.find((t) => t.linkedOrderId !== null);
    expect(linked).toBeDefined();
    await user.type(screen.getByLabelText("Search orders"), linked!.linkedOrderId!);
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(2));
    await user.click(screen.getAllByRole("row")[1]);

    const section = screen.getByRole("region", { name: "Support tickets" });
    expect(section).toHaveTextContent(linked!.id);
  });
});
