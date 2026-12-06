import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { setApi } from "./api";
import * as store from "./api/dataStore";
import { AuthenticationError, ValidationError } from "./api/errors";
import type { HttpApi } from "./api/httpApi";
import { clearSession, loadSession, saveSession } from "./api/session";
import { notifySessionExpired } from "./api/sessionEvents";
import type { CurrentUser } from "./types";

const ana: CurrentUser = { id: 7, email: "ana@example.com", name: "Ana", role: "agent" };
const PASSWORD = "correct-horse-battery";

/** A stand-in for the Flask API: the in-memory store plus login/me. */
function fakeServer(meResult: () => Promise<CurrentUser> = async () => ana): HttpApi {
  return {
    ...store,
    login: vi.fn(async (email: string, password: string) => {
      if (email !== ana.email || password !== PASSWORD) {
        throw new AuthenticationError("Incorrect email or password.");
      }
      return { token: "token-1", user: ana };
    }),
    me: vi.fn(meResult),
    changePassword: vi.fn(async (current: string) => {
      if (current !== PASSWORD) throw new ValidationError("Your current password is not correct.");
      return { token: "token-2", user: ana };
    }),
    listUsers: vi.fn(async () => [ana]),
    updateUser: vi.fn(async (_id: number, changes) => ({ ...ana, ...changes })),
    deleteUser: vi.fn(async () => undefined),
    createUser: vi.fn(async (input) => ({
      id: 8,
      email: input.email,
      name: input.name,
      role: input.role,
    })),
  };
}

function renderWithServer(api: HttpApi) {
  setApi(api);
  render(<App serverApi={api} />);
}

describe("App in server mode", () => {
  beforeEach(() => {
    store.__resetStoreForTests(4, 6);
    clearSession();
  });

  afterEach(() => {
    setApi(store);
    clearSession();
  });

  it("asks for a sign-in and rejects a wrong password", async () => {
    const user = userEvent.setup();
    renderWithServer(fakeServer());

    expect(screen.getByRole("heading", { name: "Sign in to OpsDesk" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Email"), ana.email);
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(loadSession()).toBeNull();
  });

  it("signs in, loads the app and shows who is signed in", async () => {
    const user = userEvent.setup();
    renderWithServer(fakeServer());

    await user.type(screen.getByLabelText("Email"), ana.email);
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(loadSession()?.token).toBe("token-1");
  });

  it("signs out back to the sign-in page", async () => {
    saveSession({ token: "token-1", user: ana });
    const user = userEvent.setup();
    renderWithServer(fakeServer());

    await screen.findByRole("heading", { name: "Dashboard" });
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(screen.getByRole("heading", { name: "Sign in to OpsDesk" })).toBeInTheDocument();
    expect(loadSession()).toBeNull();
  });

  it("returns to sign-in with an explanation when the session expires", async () => {
    saveSession({ token: "token-1", user: ana });
    renderWithServer(fakeServer());
    await screen.findByRole("heading", { name: "Dashboard" });

    act(() => notifySessionExpired());

    expect(await screen.findByText("Your session has expired. Sign in again.")).toBeInTheDocument();
    expect(loadSession()).toBeNull();
  });

  it("does not trust a stored session the server no longer accepts", async () => {
    saveSession({ token: "revoked", user: ana });
    renderWithServer(
      fakeServer(async () => {
        throw new AuthenticationError("Invalid authentication token.");
      })
    );

    expect(await screen.findByText("Your session has ended. Sign in again.")).toBeInTheDocument();
  });

  it("keeps a stored session when the server is merely unreachable", async () => {
    saveSession({ token: "token-1", user: ana });
    renderWithServer(
      fakeServer(async () => {
        throw new Error("Could not reach the server.");
      })
    );
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("shows the Team tab to admins only", async () => {
    saveSession({ token: "token-1", user: { ...ana, role: "admin" } });
    renderWithServer(fakeServer(async () => ({ ...ana, role: "admin" })));
    expect(await screen.findByRole("tab", { name: "Team" })).toBeInTheDocument();
  });

  it("hides the Team tab from agents, even via a link", async () => {
    window.history.replaceState(null, "", "/?view=team");
    saveSession({ token: "token-1", user: ana });
    renderWithServer(fakeServer());
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Team" })).not.toBeInTheDocument();
    window.history.replaceState(null, "", "/");
  });

  it("changes the password and keeps the session with the new token", async () => {
    saveSession({ token: "token-1", user: ana });
    const user = userEvent.setup();
    renderWithServer(fakeServer());
    await screen.findByRole("heading", { name: "Dashboard" });

    await user.click(screen.getByRole("button", { name: "Change password" }));
    const dialog = screen.getByRole("dialog", { name: "Change password" });
    await user.type(within(dialog).getByLabelText("Current password"), "nope");
    await user.type(within(dialog).getByLabelText("New password"), "a-brand-new-password");
    await user.type(within(dialog).getByLabelText("Repeat new password"), "a-brand-new-password");
    await user.click(within(dialog).getByRole("button", { name: "Change password" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("not correct");

    await user.type(within(dialog).getByLabelText("Current password"), PASSWORD);
    await user.click(within(dialog).getByRole("button", { name: "Change password" }));
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(loadSession()?.token).toBe("token-2");
  });
});
