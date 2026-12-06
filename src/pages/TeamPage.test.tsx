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

function renderTeam(overrides: Partial<HttpApi> = {}) {
  const api = {
    listUsers: vi.fn(async () => [ana]),
    createUser: vi.fn(async (input: { email: string; name: string; role: "agent" | "admin" }) => ({
      id: 2,
      email: input.email,
      name: input.name,
      role: input.role,
    })),
    ...overrides,
  } as unknown as HttpApi;
  render(
    <ToastProvider>
      <TeamPage api={api} />
      <ToastContainer />
    </ToastProvider>
  );
  return { api, user: userEvent.setup() };
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, password = "long-enough-pw") {
  await user.type(screen.getByLabelText("Name"), "Ben Okafor");
  await user.type(screen.getByLabelText("Email"), "ben@example.com");
  await user.type(screen.getByLabelText("Temporary password"), password);
}

describe("TeamPage", () => {
  it("lists the team", async () => {
    renderTeam();
    const table = await screen.findByRole("table");
    expect(within(table).getByText("ana@example.com")).toBeInTheDocument();
    expect(within(table).getByText("Admin")).toBeInTheDocument();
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
      email: "ben@example.com",
      password: "long-enough-pw",
      role: "agent",
    });
    expect(within(screen.getByRole("table")).getByText("ben@example.com")).toBeInTheDocument();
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
});
