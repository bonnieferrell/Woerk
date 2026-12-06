import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TicketsPage } from "./TicketsPage";
import { renderWithProviders } from "../test/testUtils";
import { __failNextRequestForTests, __resetStoreForTests } from "../api/dataStore";

// jsdom's Blob has no text() method, but its FileReader can read one.
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("TicketsPage", () => {
  beforeEach(() => {
    // Small, known dataset so filtering behavior is predictable per test,
    // independent of the larger dataset used by the running app.
    __resetStoreForTests(4, 6);
  });

  it("preserves a row's selection after the filters change what is visible", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);

    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const rows = screen.getAllByRole("row").slice(1); // drop header row
    const firstRow = rows[0];
    const checkbox = within(firstRow).getByRole("checkbox");
    const rowId = within(firstRow).getAllByRole("cell")[1].textContent;

    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    // Search for something that should filter this exact ticket out of view.
    await user.type(screen.getByLabelText("Search tickets"), "zzz-no-match-zzz");
    await waitFor(() => expect(screen.getByText(/No tickets match/i)).toBeInTheDocument());

    // Clear the filter again; the same row should still show as selected.
    await user.clear(screen.getByLabelText("Search tickets"));
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const restoredRow = screen
      .getAllByRole("row")
      .slice(1)
      .find((row) => within(row).getAllByRole("cell")[1].textContent === rowId);
    expect(restoredRow).toBeDefined();
    expect(within(restoredRow!).getByRole("checkbox")).toBeChecked();
  });

  it("opens the new ticket form and creates a ticket", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);

    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "New ticket" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Subject"), "Test ticket subject");
    await user.type(screen.getByLabelText("Description"), "Test description");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const table = screen.getByRole("table");
    expect(within(table).getByText("Test ticket subject")).toBeInTheDocument();
  });

  it("applies a bulk status update to every selected ticket", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);

    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const rows = screen.getAllByRole("row").slice(1);
    await user.click(within(rows[0]).getByRole("checkbox"));
    await user.click(within(rows[1]).getByRole("checkbox"));

    expect(screen.getByText("2 selected")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Set status"), "closed");

    await waitFor(() => {
      const updatedRows = screen.getAllByRole("row").slice(1);
      expect(within(updatedRows[0]).getByText("Closed")).toBeInTheDocument();
      expect(within(updatedRows[1]).getByText("Closed")).toBeInTheDocument();
    });
  });

  it("reports a failed bulk update and keeps the selection for a retry", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const rows = screen.getAllByRole("row").slice(1);
    await user.click(within(rows[0]).getByRole("checkbox"));

    __failNextRequestForTests("Server unavailable");
    await user.selectOptions(screen.getByLabelText("Set status"), "closed");

    expect(
      await screen.findByText(/Could not update 1 ticket\(s\): Server unavailable/)
    ).toBeInTheDocument();
    expect(screen.getByText("1 selected")).toBeInTheDocument();
    expect(within(rows[0]).getByRole("checkbox")).toBeChecked();
  });

  it("reports a failed single status change without changing the ticket", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getAllByRole("row")[1]);
    const select = screen.getByLabelText("Status", { selector: "#ticket-status-select" });
    const before = (select as HTMLSelectElement).value;
    const next = before === "closed" ? "open" : "closed";

    __failNextRequestForTests("Server unavailable");
    await user.selectOptions(select, next);

    expect(
      await screen.findByText(/Could not update ticket TCK-\d+: Server unavailable/)
    ).toBeInTheDocument();
    expect(select).toHaveValue(before);
  });

  it("keeps the new-ticket dialog open and explains a failed create", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "New ticket" }));
    await user.type(screen.getByLabelText("Subject"), "Will fail");
    await user.type(screen.getByLabelText("Description"), "Server is down");

    __failNextRequestForTests("Server unavailable");
    await user.click(screen.getByRole("button", { name: "Create ticket" }));

    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Server unavailable");
    expect(within(dialog).getByLabelText("Subject")).toHaveValue("Will fail");
  });

  it("tells the user when selected tickets are hidden by the filters", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(within(screen.getAllByRole("row")[1]).getByRole("checkbox"));
    await user.type(screen.getByLabelText("Search tickets"), "zzz-no-match-zzz");

    expect(await screen.findByText(/1 selected \(1 hidden by filters\)/)).toBeInTheDocument();
  });

  it("changes priority and assignee from the detail panel", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const row = screen.getAllByRole("row")[1];
    await user.click(row);
    await user.selectOptions(
      screen.getByLabelText("Priority", { selector: "select#ticket-priority-select" }),
      "urgent"
    );
    expect(await screen.findByText(/set to urgent priority/)).toBeInTheDocument();
    expect(within(row).getByText("Urgent")).toBeInTheDocument();

    const assignee = screen.getByLabelText("Assignee");
    await user.clear(assignee);
    await user.type(assignee, "Zoe");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/assigned to Zoe/)).toBeInTheDocument();
    expect(within(row).getByText("Zoe")).toBeInTheDocument();
  });

  it("records changes and comments in the ticket's history", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.click(screen.getAllByRole("row")[1]);
    await user.selectOptions(
      screen.getByLabelText("Priority", { selector: "select#ticket-priority-select" }),
      "urgent"
    );
    await user.type(screen.getByLabelText("Add a comment"), "Escalated");
    await user.click(screen.getByRole("button", { name: "Post comment" }));

    const history = screen.getByRole("region", { name: "History" });
    expect(await within(history).findByText("You added a comment")).toBeInTheDocument();
    expect(
      within(history).getByText(/You changed priority from \w+ to Urgent/)
    ).toBeInTheDocument();
  });

  it("sorts by a column and reverses on a second click", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    const idHeader = screen.getByRole("columnheader", { name: "ID" });
    await user.click(within(idHeader).getByRole("button"));
    expect(idHeader).toHaveAttribute("aria-sort", "ascending");
    const firstId = () => within(screen.getAllByRole("row")[1]).getAllByRole("cell")[1].textContent;
    expect(firstId()).toBe("TCK-2000");

    await user.click(within(idHeader).getByRole("button"));
    expect(idHeader).toHaveAttribute("aria-sort", "descending");
    expect(firstId()).toBe("TCK-2005");
    expect(screen.getByRole("columnheader", { name: "Updated" })).not.toHaveAttribute("aria-sort");
  });

  describe("CSV export", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("downloads exactly the filtered tickets", async () => {
      const created: Blob[] = [];
      vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
        created.push(blob as Blob);
        return "blob:tickets";
      });
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
      const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

      const user = userEvent.setup();
      renderWithProviders(<TicketsPage />);
      await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
      const visible = screen.getAllByRole("row").length - 1;

      await user.click(screen.getByRole("button", { name: "Export CSV" }));

      expect(click).toHaveBeenCalledTimes(1);
      const text = await readBlob(created[0]);
      const lines = text
        .replace(/^\uFEFF/, "")
        .trim()
        .split("\r\n");
      expect(lines[0]).toMatch(/^ID,Subject,Status/);
      expect(lines).toHaveLength(visible + 1);
      expect(await screen.findByText(`Exported ${visible} ticket(s).`)).toBeInTheDocument();
    });

    it("is disabled when nothing matches", async () => {
      const user = userEvent.setup();
      renderWithProviders(<TicketsPage />);
      await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
      await user.type(screen.getByLabelText("Search tickets"), "zzz-no-match-zzz");
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled()
      );
    });
  });

  it("filters by assignee, including unassigned tickets", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());

    await user.selectOptions(screen.getByLabelText("Assigned to"), "Unassigned");
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toHaveTextContent("Unassigned");
  });

  it("does not offer deletion without an admin signed in", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TicketsPage />);
    await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
    await user.click(screen.getAllByRole("row")[1]);
    expect(screen.queryByRole("button", { name: "Delete ticket" })).not.toBeInTheDocument();
  });
});
