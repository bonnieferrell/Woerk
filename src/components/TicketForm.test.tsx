import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TicketForm } from "./TicketForm";
import { renderWithProviders } from "../test/testUtils";

describe("TicketForm", () => {
  it("has a labelled input for every field", () => {
    renderWithProviders(<TicketForm onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByLabelText("Subject")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toBeInTheDocument();
    expect(screen.getByLabelText("Priority")).toBeInTheDocument();
    expect(screen.getByLabelText("Linked order (optional)")).toBeInTheDocument();
  });

  it("shows a validation error and does not submit when subject is empty", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TicketForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText("Description"), "Some description");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Subject is required.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits with the entered values on valid input", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TicketForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText("Subject"), "Package lost");
    await user.type(screen.getByLabelText("Description"), "Never arrived");
    await user.selectOptions(screen.getByLabelText("Priority"), "urgent");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "Package lost",
        description: "Never arrived",
        priority: "urgent",
        status: "open",
        linkedOrderId: null,
      })
    );
  });

  it("calls onCancel when Cancel is clicked", async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<TicketForm onSubmit={vi.fn()} onCancel={onCancel} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows a failed submission inside the form and re-enables it", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Server unavailable"));
    const user = userEvent.setup();
    renderWithProviders(<TicketForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText("Subject"), "Package lost");
    await user.type(screen.getByLabelText("Description"), "Never arrived");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(screen.getByRole("button", { name: "Create ticket" })).toBeEnabled();
    expect(screen.getByLabelText("Subject")).toHaveValue("Package lost");
  });

  it("submits only once while a submission is pending", async () => {
    const onSubmit = vi.fn(() => new Promise<void>(() => {}));
    const user = userEvent.setup();
    renderWithProviders(<TicketForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText("Subject"), "Package lost");
    await user.type(screen.getByLabelText("Description"), "Never arrived");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    const pending = screen.getByRole("button", { name: /Creating/ });
    expect(pending).toBeDisabled();
    await user.click(pending);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
