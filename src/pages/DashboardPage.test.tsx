import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { DashboardPage } from "./DashboardPage";
import { renderWithProviders } from "../test/testUtils";
import { __resetStoreForTests, fetchTickets } from "../api/dataStore";

describe("DashboardPage", () => {
  beforeEach(() => {
    __resetStoreForTests(4, 12);
  });

  it("lists the five most recently updated tickets, newest first", async () => {
    renderWithProviders(<DashboardPage />);
    await screen.findByRole("heading", { name: "Dashboard" });

    const expected = (await fetchTickets())
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, 5)
      .map((t) => t.subject);

    const section = screen.getByRole("region", { name: "Recently updated" });
    const items = within(section).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    items.forEach((item, i) => expect(item).toHaveTextContent(expected[i]));
  });

  it("counts tickets per status", async () => {
    renderWithProviders(<DashboardPage />);
    await screen.findByRole("heading", { name: "Dashboard" });

    const openCount = (await fetchTickets()).filter((t) => t.status === "open").length;
    const card = screen.getByText("Open", { selector: ".stat-card__label" }).parentElement!;
    expect(card).toHaveTextContent(String(openCount));
  });

  it("shows an empty state when there are no tickets", async () => {
    __resetStoreForTests(0, 0);
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText("No tickets yet.")).toBeInTheDocument();
  });

  it("shows open work by priority and the tickets waiting longest", async () => {
    renderWithProviders(<DashboardPage />);
    await screen.findByRole("heading", { name: "Dashboard" });
    const open = (await fetchTickets()).filter((t) =>
      ["open", "in_progress", "waiting"].includes(t.status)
    );

    const breakdown = screen.getByRole("region", { name: "Open tickets by priority" });
    const urgent = open.filter((t) => t.priority === "urgent").length;
    expect(within(breakdown).getByText("Urgent").parentElement).toHaveTextContent(
      `Urgent${urgent}`
    );

    const waiting = screen.getByRole("region", { name: "Waiting longest" });
    const oldest = [...open].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    expect(within(waiting).getAllByRole("listitem")[0]).toHaveTextContent(oldest.subject);
  });

  it("congratulates the team when nothing is open", async () => {
    __resetStoreForTests(0, 0);
    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText("No open tickets. Nice work.")).toBeInTheDocument();
  });
});
