import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TicketDetailPanel } from "./TicketDetailPanel";
import { renderWithProviders } from "../test/testUtils";
import type { Ticket } from "../types";

const ticket: Ticket = {
  id: "TCK-1",
  subject: "Parcel lost",
  description: "Never arrived",
  status: "open",
  priority: "medium",
  createdAt: "2026-06-01T12:00:00.000Z",
  updatedAt: "2026-06-01T12:00:00.000Z",
  assignee: "Ana",
  linkedOrderId: null,
};

function renderPanel(overrides: Partial<Ticket> = {}) {
  const onUpdate = vi.fn().mockResolvedValue(undefined);
  renderWithProviders(
    <TicketDetailPanel
      ticket={{ ...ticket, ...overrides }}
      onUpdate={onUpdate}
      assigneeSuggestions={["Ana", "Ben"]}
    />
  );
  return { onUpdate, user: userEvent.setup() };
}

describe("TicketDetailPanel", () => {
  it("prompts for a selection when no ticket is open", () => {
    renderWithProviders(<TicketDetailPanel ticket={null} onUpdate={vi.fn()} />);
    expect(screen.getByText("Select a ticket to see its details.")).toBeInTheDocument();
  });

  it("changes status and priority", async () => {
    const { onUpdate, user } = renderPanel();
    await user.selectOptions(screen.getByLabelText("Status"), "waiting");
    expect(onUpdate).toHaveBeenLastCalledWith("TCK-1", { status: "waiting" });
    await user.selectOptions(screen.getByLabelText("Priority"), "urgent");
    expect(onUpdate).toHaveBeenLastCalledWith("TCK-1", { priority: "urgent" });
  });

  it("reassigns with a trimmed name and enables Save only when something changed", async () => {
    const { onUpdate, user } = renderPanel();
    const input = screen.getByLabelText("Assignee");
    expect(input).toHaveValue("Ana");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    await user.clear(input);
    await user.type(input, "  Ben  ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onUpdate).toHaveBeenCalledWith("TCK-1", { assignee: "Ben" });
  });

  it("unassigns when the field is cleared", async () => {
    const { onUpdate, user } = renderPanel();
    await user.clear(screen.getByLabelText("Assignee"));
    await user.click(screen.getByRole("button", { name: "Unassign" }));
    expect(onUpdate).toHaveBeenCalledWith("TCK-1", { assignee: null });
  });

  it("offers known assignees as suggestions", () => {
    renderPanel();
    const listId = screen.getByLabelText("Assignee").getAttribute("list");
    const options = document.getElementById(listId!)!.querySelectorAll("option");
    expect([...options].map((o) => o.value)).toEqual(["Ana", "Ben"]);
  });
});
