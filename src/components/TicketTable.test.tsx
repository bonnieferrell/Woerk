import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TicketTable } from "./TicketTable";
import type { Ticket } from "../types";

function makeTicket(id: string): Ticket {
  const now = new Date().toISOString();
  return {
    id,
    subject: `Subject ${id}`,
    description: "desc",
    status: "open",
    priority: "low",
    createdAt: now,
    updatedAt: now,
    assignee: null,
    linkedOrderId: null,
  };
}

function renderTable(selected: string[]) {
  const tickets = [makeTicket("TCK-1"), makeTicket("TCK-2")];
  const all = tickets.every((t) => selected.includes(t.id));
  render(
    <TicketTable
      tickets={tickets}
      activeTicketId={null}
      isSelected={(id) => selected.includes(id)}
      onToggleSelect={vi.fn()}
      onOpen={vi.fn()}
      allVisibleSelected={all}
      someVisibleSelected={selected.length > 0}
      onToggleSelectAll={vi.fn()}
    />
  );
  return screen.getByRole("checkbox", { name: "Select all visible tickets" }) as HTMLInputElement;
}

describe("TicketTable select-all checkbox", () => {
  it("is unchecked and not indeterminate when nothing is selected", () => {
    const box = renderTable([]);
    expect(box.checked).toBe(false);
    expect(box.indeterminate).toBe(false);
  });

  it("is indeterminate when only some visible tickets are selected", () => {
    const box = renderTable(["TCK-1"]);
    expect(box.checked).toBe(false);
    expect(box.indeterminate).toBe(true);
  });

  it("is checked and not indeterminate when every visible ticket is selected", () => {
    const box = renderTable(["TCK-1", "TCK-2"]);
    expect(box.checked).toBe(true);
    expect(box.indeterminate).toBe(false);
  });
});
