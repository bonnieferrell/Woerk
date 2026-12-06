import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "./Modal";

function Harness({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Test modal" isOpen onClose={onClose}>
      <button type="button">First</button>
      <button type="button">Second</button>
    </Modal>
  );
}

describe("Modal", () => {
  it("renders nothing when closed", () => {
    render(
      <Modal title="Hidden" isOpen={false} onClose={() => {}}>
        <p>content</p>
      </Modal>
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("exposes dialog semantics and a labelled title", () => {
    render(<Harness onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("heading", { name: "Test modal" })).toBeInTheDocument();
  });

  it("moves focus into the dialog when it opens", () => {
    render(<Harness onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
  });

  it("calls onClose when Escape is pressed", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Harness onClose={onClose} />);

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when the close button is activated", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Harness onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps focus where it is when the parent re-renders with a new onClose", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness onClose={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Second" }));
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();

    // Parents typically pass an inline arrow, i.e. a new function each render.
    rerender(<Harness onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
  });

  it("calls the latest onClose after the parent re-renders", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<Harness onClose={first} />);

    rerender(<Harness onClose={second} />);
    await user.keyboard("{Escape}");

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("skips disabled controls when moving focus into the dialog", () => {
    render(
      <Modal title="Disabled first" isOpen onClose={() => {}}>
        <input aria-label="Disabled field" disabled />
        <input aria-label="Enabled field" />
      </Modal>
    );
    expect(screen.getByLabelText("Enabled field")).toHaveFocus();
  });

  it("restores focus to the trigger element when the modal closes", async () => {
    const user = userEvent.setup();
    render(<ToggleHarness />);

    await user.click(screen.getByRole("button", { name: "Open modal" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open modal" })).toHaveFocus();
  });
});

function ToggleHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open modal
      </button>
      <Modal title="Toggle test" isOpen={open} onClose={() => setOpen(false)}>
        <button type="button">Inside</button>
      </Modal>
    </div>
  );
}
