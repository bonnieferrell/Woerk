import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OrderForm } from "./OrderForm";

async function fillValidOrder(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Customer name"), "Ada Test");
  await user.type(screen.getByLabelText("Customer email"), "ada@example.com");
  await user.type(screen.getByLabelText("Item name"), "Cable");
  await user.clear(screen.getByLabelText("Quantity"));
  await user.type(screen.getByLabelText("Quantity"), "3");
  await user.clear(screen.getByLabelText("Price (USD)"));
  await user.type(screen.getByLabelText("Price (USD)"), "29.99");
}

describe("OrderForm", () => {
  it("submits the entered values", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await fillValidOrder(user);
    await user.click(screen.getByRole("button", { name: "Create order" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        customerName: "Ada Test",
        customerEmail: "ada@example.com",
        status: "pending",
        items: [expect.objectContaining({ name: "Cable", quantity: 3, price: 29.99 })],
      })
    );
  });

  it("rejects an invalid email without submitting", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await fillValidOrder(user);
    await user.clear(screen.getByLabelText("Customer email"));
    await user.type(screen.getByLabelText("Customer email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Create order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows a failed submission inside the form", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Server unavailable"));
    const user = userEvent.setup();
    render(<OrderForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await fillValidOrder(user);
    await user.click(screen.getByRole("button", { name: "Create order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(screen.getByRole("button", { name: "Create order" })).toBeEnabled();
  });

  it("does not treat an empty price as a free item", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await fillValidOrder(user);
    await user.clear(screen.getByLabelText("Price (USD)"));
    await user.click(screen.getByRole("button", { name: "Create order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Price must be a number/);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a fractional quantity", async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<OrderForm onSubmit={onSubmit} onCancel={vi.fn()} />);

    await fillValidOrder(user);
    await user.clear(screen.getByLabelText("Quantity"));
    await user.type(screen.getByLabelText("Quantity"), "1.5");
    await user.click(screen.getByRole("button", { name: "Create order" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/whole number/);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
