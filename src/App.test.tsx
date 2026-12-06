import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { __failNextRequestForTests, __resetStoreForTests } from "./api/dataStore";

describe("App", () => {
  beforeEach(() => {
    __resetStoreForTests(4, 6);
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("loads and shows the dashboard", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("explains a failed load and recovers when the user retries", async () => {
    __failNextRequestForTests("Service unavailable");
    const user = userEvent.setup();
    render(<App />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load data");
    expect(alert).toHaveTextContent("Service unavailable");

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("switches pages from the tab bar", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Dashboard" });

    await user.click(screen.getByRole("tab", { name: "Orders" }));
    expect(await screen.findByRole("heading", { name: "Orders" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "nav-tab-orders");
  });

  it("opens the tab and ticket filters named in the URL", async () => {
    // Two of the six seeded tickets are high priority, so the table renders.
    window.history.replaceState(null, "", "/?view=tickets&priority=high&sort=id");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Tickets" })).toBeInTheDocument();
    expect(screen.getByLabelText("Priority", { selector: "#priority-filter" })).toHaveValue("high");
    expect(await screen.findByRole("columnheader", { name: "ID" })).toHaveAttribute(
      "aria-sort",
      "ascending"
    );
  });

  it("writes the open tab and filters back to the URL", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Dashboard" });

    await user.click(screen.getByRole("tab", { name: "Tickets" }));
    await screen.findByRole("table");
    await user.selectOptions(
      screen.getByLabelText("Status", { selector: "#status-filter" }),
      "open"
    );
    expect(window.location.search).toBe("?view=tickets&status=open");

    await user.click(screen.getByRole("tab", { name: "Orders" }));
    expect(window.location.search).toBe("?view=orders");
  });
});
