import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TeamPage } from "./TeamPage";
import { ToastProvider } from "../context/ToastContext";
import { ToastContainer } from "../components/ToastContainer";
import { ApiError } from "../api/errors";
import type { HttpApi } from "../api/httpApi";
import type { CurrentUser } from "../types";

const ana: CurrentUser = { id: 1, email: "ana@example.com", name: "Ana", role: "admin" };
const ben: CurrentUser = { id: 2, email: "ben@example.com", name: "Ben", role: "agent" };

function renderTeam(overrides: Partial<HttpApi> = {}) {
  const api = {
    listUsers: vi.fn(async () => [ana, ben]),
    updateUser: vi.fn(async (id: number, changes: { role?: "agent" | "admin" }) => ({
      ...ben,
      id,
      ...changes,
    })),
    deleteUser: vi.fn(async () => undefined),
    createUser: vi.fn(async (input: { email: string; name: string; role: "agent" | "admin" }) => ({
      id: 3,
      email: input.email,
      name: input.name,
      role: input.role,
    })),
    ...overrides,
  } as unknown as HttpApi;
  render(
    <ToastProvider>
      <TeamPage api={api} currentUserId={ana.id} />
      <ToastContainer />
    </ToastProvider>
  );
  return { api, user: userEvent.setup() };
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, password = "long-enough-pw") {
  await user.type(screen.getByLabelText("Name"), "Ben Okafor");
  await user.type(screen.getByLabelText("Email"), "ben.okafor@example.com");
  await user.type(screen.getByLabelText("Temporary password"), password);
}

describe("TeamPage", () => {
  it("lists the team", async () => {
    renderTeam();
    const table = await screen.findByRole("table");
    expect(within(table).getByText("ana@example.com")).toBeInTheDocument();
    expect(within(table).getByLabelText("Role for Ana")).toHaveValue("admin");
    expect(within(table).getByLabelText("Role for Ben")).toHaveValue("agent");
  });

  it("adds someone, shows them in the list and clears the form", async () => {
    const { api, user } = renderTeam();
    await screen.findByRole("table");
    await fillForm(user);
    await user.selectOptions(screen.getByLabelText("Role"), "agent");
    await user.click(screen.getByRole("button", { name: "Add to team" }));

    expect(await screen.findByText("Ben Okafor can now sign in as agent.")).toBeInTheDocument();
    expect(api.createUser).toHaveBeenCalledWith({
      name: "Ben Okafor",
      email: "ben.okafor@example.com",
      password: "long-enough-pw",
      role: "agent",
    });
    expect(
      within(screen.getByRole("table")).getByText("ben.okafor@example.com")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(screen.getByLabelText("Temporary password")).toHaveValue("");
  });

  it("checks the password length before contacting the server", async () => {
    const { api, user } = renderTeam();
    await fillForm(user, "short");
    await user.click(screen.getByRole("button", { name: "Add to team" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 10 characters");
    expect(api.createUser).not.toHaveBeenCalled();
  });

  it("shows the server's reason when an add fails", async () => {
    const { user } = renderTeam({
      createUser: vi.fn(async () => {
        throw new ApiError("A user with that email already exists.", 409, "conflict");
      }),
    });
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Add to team" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already exists");
    expect(screen.getByLabelText("Name")).toHaveValue("Ben Okafor");
  });

  it("explains a failed load and retries", async () => {
    const listUsers = vi
      .fn()
      .mockRejectedValueOnce(new Error("Server unavailable"))
      .mockResolvedValueOnce([ana]);
    const { user } = renderTeam({ listUsers });
    expect(
      await screen.findByText(/Could not load the team: Server unavailable/)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("changes someone's role", async () => {
    const { api, user } = renderTeam();
    await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText("Role for Ben"), "admin");
    expect(await screen.findByText("Ben is now admin.")).toBeInTheDocument();
    expect(api.updateUser).toHaveBeenCalledWith(2, { role: "admin" });
    expect(screen.getByLabelText("Role for Ben")).toHaveValue("admin");
  });

  it("reports a refused role change and keeps the old role", async () => {
    const { user } = renderTeam({
      updateUser: vi.fn(async () => {
        throw new ApiError("OpsDesk needs at least one admin.", 409, "conflict");
      }),
    });
    await screen.findByRole("table");
    await user.selectOptions(screen.getByLabelText("Role for Ana"), "agent");
    expect(
      await screen.findByText(/Could not change Ana's role: OpsDesk needs at least one admin/)
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Role for Ana")).toHaveValue("admin");
  });

  it("removes someone after confirmation, but never offers to remove yourself", async () => {
    const { api, user } = renderTeam();
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("button", { name: /Remove/ })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Remove Ben" }));
    const dialog = screen.getByRole("dialog", { name: "Remove Ben?" });
    await user.click(within(dialog).getByRole("button", { name: "Keep" }));
    expect(api.deleteUser).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Remove Ben" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Remove Ben?" })).getByRole("button", {
        name: "Remove",
      })
    );
    expect(await screen.findByText("Ben can no longer sign in.")).toBeInTheDocument();
    expect(api.deleteUser).toHaveBeenCalledWith(2);
    expect(
      within(screen.getByRole("table")).queryByText("ben@example.com")
    ).not.toBeInTheDocument();
  });
});
