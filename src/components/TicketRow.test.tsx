import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TicketRow } from "./TicketRow";
import type { Ticket } from "../types";

const ticket: Ticket = {
  id: "TCK-1",
  subject: "Order missing",
  description: "desc",
  status: "open",
  priority: "high",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  assignee: null,
  linkedOrderId: null,
};

function renderRow(props: Partial<Parameters<typeof TicketRow>[0]> = {}) {
  const onToggleSelect = vi.fn();
  const onOpen = vi.fn();
  render(
    <table>
      <tbody>
        <TicketRow
          ticket={ticket}
          isSelected={false}
          isActive={false}
          onToggleSelect={onToggleSelect}
          onOpen={onOpen}
          {...props}
        />
      </tbody>
    </table>
  );
  return { onToggleSelect, onOpen };
}

describe("TicketRow", () => {
  it("toggles selection with Space on the checkbox without opening the ticket", async () => {
    const user = userEvent.setup();
    const { onToggleSelect, onOpen } = renderRow();

    screen.getByRole("checkbox").focus();
    await user.keyboard(" ");

    expect(onToggleSelect).toHaveBeenCalledWith("TCK-1");
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("opens the ticket with Enter when the row itself is focused", async () => {
    const user = userEvent.setup();
    const { onOpen } = renderRow();

    screen.getAllByRole("row")[0].focus();
    await user.keyboard("{Enter}");

    expect(onOpen).toHaveBeenCalledWith("TCK-1");
  });

  it("marks the active row with aria-current instead of aria-selected", () => {
    renderRow({ isActive: true });
    const row = screen.getAllByRole("row")[0];
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).not.toHaveAttribute("aria-selected");
  });
});
