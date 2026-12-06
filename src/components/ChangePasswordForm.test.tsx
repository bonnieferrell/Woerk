import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChangePasswordForm } from "./ChangePasswordForm";

async function fill(current: string, next: string, confirm: string) {
  const user = userEvent.setup();
  if (current) await user.type(screen.getByLabelText("Current password"), current);
  if (next) await user.type(screen.getByLabelText("New password"), next);
  if (confirm) await user.type(screen.getByLabelText("Repeat new password"), confirm);
  await user.click(screen.getByRole("button", { name: "Change password" }));
}

describe("ChangePasswordForm", () => {
  it.each([
    ["", "long-enough-pw", "long-enough-pw", "Enter your current password."],
    ["old-password-1", "short", "short", "at least 10 characters"],
    ["same-password-1", "same-password-1", "same-password-1", "must be different"],
    ["old-password-1", "long-enough-pw", "long-enough-px", "do not match"],
  ])("checks the input before submitting (%#)", async (current, next, confirm, message) => {
    const onSubmit = vi.fn();
    render(<ChangePasswordForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    await fill(current, next, confirm);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the current and new password", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ChangePasswordForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    await fill("old-password-1", "long-enough-pw", "long-enough-pw");
    expect(onSubmit).toHaveBeenCalledWith("old-password-1", "long-enough-pw");
  });

  it("shows a server error and clears only the current password", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Your current password is not correct."));
    render(<ChangePasswordForm onSubmit={onSubmit} onCancel={vi.fn()} />);
    await fill("old-password-1", "long-enough-pw", "long-enough-pw");
    expect(await screen.findByRole("alert")).toHaveTextContent("not correct");
    expect(screen.getByLabelText("Current password")).toHaveValue("");
    expect(screen.getByLabelText("New password")).toHaveValue("long-enough-pw");
  });
});
