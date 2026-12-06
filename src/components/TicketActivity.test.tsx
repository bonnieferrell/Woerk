import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { TicketActivity } from "./TicketActivity";
import { renderWithProviders } from "../test/testUtils";
import { __failNextRequestForTests, __resetStoreForTests, fetchTickets } from "../api/dataStore";

describe("TicketActivity", () => {
  beforeEach(() => {
    __resetStoreForTests(3, 4);
  });

  it("shows the ticket's history, newest first", async () => {
    const [ticket] = await fetchTickets();
    renderWithProviders(<TicketActivity ticket={ticket} />);

    const history = await screen.findByRole("region", { name: "History" });
    const items = await within(history).findAllByRole("listitem");
    expect(items[items.length - 1]).toHaveTextContent("System created the ticket");
    expect(screen.getByText("No comments yet.")).toBeInTheDocument();
  });

  it("posts a comment and clears the field", async () => {
    const [ticket] = await fetchTickets();
    const user = userEvent.setup();
    renderWithProviders(<TicketActivity ticket={ticket} />);
    await screen.findByText("No comments yet.");

    await user.type(screen.getByLabelText("Add a comment"), "Called the courier.");
    await user.click(screen.getByRole("button", { name: "Post comment" }));

    const comments = await screen.findByRole("region", { name: "Comments" });
    expect(await within(comments).findByText("Called the courier.")).toBeInTheDocument();
    expect(within(comments).getByText("You")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a comment")).toHaveValue("");
  });

  it("refuses a blank comment", async () => {
    const [ticket] = await fetchTickets();
    const user = userEvent.setup();
    renderWithProviders(<TicketActivity ticket={ticket} />);

    await user.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Write a comment first.");
    expect(screen.getByLabelText("Add a comment")).toHaveAttribute("aria-invalid", "true");
  });

  it("explains a failed load and retries", async () => {
    const [ticket] = await fetchTickets();
    // Comments and history are requested together; fail both.
    __failNextRequestForTests("Server unavailable", 2);
    const user = userEvent.setup();
    renderWithProviders(<TicketActivity ticket={ticket} />);

    expect(
      await screen.findByText(/Could not load activity: Server unavailable/)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No comments yet.")).toBeInTheDocument();
  });
});
