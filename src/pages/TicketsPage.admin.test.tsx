import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TicketsPage } from "./TicketsPage";
import { renderWithProviders } from "../test/testUtils";
import { setApi } from "../api";
import * as store from "../api/dataStore";
import type { HttpApi } from "../api/httpApi";
import { clearSession, saveSession } from "../api/session";
import type { CurrentUser } from "../types";

const admin: CurrentUser = { id: 1, email: "admin@example.com", name: "Admin", role: "admin" };

function serverApiFor(user: CurrentUser): HttpApi {
  return {
    ...store,
    login: vi.fn(),
    me: vi.fn(async () => user),
    changePassword: vi.fn(),
    listUsers: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    deleteUser: vi.fn(),
  } as unknown as HttpApi;
}

describe("TicketsPage for an admin", () => {
  beforeEach(() => {
    store.__resetStoreForTests(3, 5);
    saveSession({ token: "t", user: admin });
  });

  afterEach(() => {
    setApi(store);
    clearSession();
  });

  it("deletes a ticket after confirmation", async () => {
    const api = serverApiFor(admin);
    setApi(api);
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />, { serverApi: api });
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const row = screen.getAllByRole("row")[1];
    const id = within(row).getAllByRole("cell")[1].textContent!;
    await user.click(row);
    await user.click(await screen.findByRole("button", { name: "Delete ticket" }));
    const dialog = screen.getByRole("dialog", { name: `Delete ${id}?` });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(`Ticket ${id} deleted.`)).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: id })).not.toBeInTheDocument();
    expect(screen.getByText("Select a ticket to see its details.")).toBeInTheDocument();
  });

  it("hides deletion from agents", async () => {
    const agent = { ...admin, role: "agent" as const };
    saveSession({ token: "t", user: agent });
    const api = serverApiFor(agent);
    setApi(api);
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />, { serverApi: api });
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
    await user.click(screen.getAllByRole("row")[1]);
    expect(screen.queryByRole("button", { name: "Delete ticket" })).not.toBeInTheDocument();
  });
});
