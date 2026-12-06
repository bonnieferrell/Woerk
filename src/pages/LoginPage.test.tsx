import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { LoginPage } from "./LoginPage";
import { AuthProvider } from "../context/AuthContext";

describe("LoginPage", () => {
  it("asks for both fields before contacting the server", async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider api={null}>
        <LoginPage notice={null} />
      </AuthProvider>
    );
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your email and password.");
  });

  it("shows a notice, such as an expired session", () => {
    render(
      <AuthProvider api={null}>
        <LoginPage notice="Your session has expired. Sign in again." />
      </AuthProvider>
    );
    expect(screen.getByRole("status")).toHaveTextContent("Your session has expired");
  });

  it("uses autocomplete hints password managers understand", () => {
    render(
      <AuthProvider api={null}>
        <LoginPage notice={null} />
      </AuthProvider>
    );
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
  });
});
