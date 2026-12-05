import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { OrdersPage } from "./OrdersPage";
import { renderWithProviders } from "../test/testUtils";
import { __failNextRequestForTests, __resetStoreForTests } from "../api/dataStore";

describe("OrdersPage", () => {
  beforeEach(() => {
    __resetStoreForTests(4, 6);
  });

  it("opens an order and updates its status", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getAllByRole("row")[1]);
    const select = screen.getByLabelText("Status");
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
    const select = screen.getByLabelText("Status");
    const before = (select as HTMLSelectElement).value;

    __failNextRequestForTests("Server unavailable");
    await user.selectOptions(select, before === "shipped" ? "delivered" : "shipped");

    expect(
      await screen.findByText(/Could not update order ORD-\d+: Server unavailable/)
    ).toBeInTheDocument();
    expect(select).toHaveValue(before);
  });
});
