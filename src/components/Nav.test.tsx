import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Nav } from "./Nav";
import { PAGE_PANEL_ID, type PageKey } from "../navigation";

function Harness() {
  const [page, setPage] = useState<PageKey>("dashboard");
  return (
    <>
      <Nav activePage={page} onChange={setPage} />
      <div id={PAGE_PANEL_ID} data-testid="panel">
        {page}
      </div>
    </>
  );
}

describe("Nav", () => {
  it("puts only the active tab in the tab order", () => {
    render(<Harness />);
    expect(screen.getByRole("tab", { name: "Dashboard" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Tickets" })).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveAttribute("tabindex", "-1");
  });

  it("moves selection AND focus with the arrow keys, reaching every tab", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.tab();
    expect(screen.getByRole("tab", { name: "Dashboard" })).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Tickets" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Tickets" })).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveFocus();
    expect(screen.getByTestId("panel")).toHaveTextContent("orders");

    // Wraps around in both directions.
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Dashboard" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveFocus();
  });

  it("supports Home and End", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.tab();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Orders" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Dashboard" })).toHaveFocus();
  });

  it("associates every tab with the page panel", () => {
    render(<Harness />);
    for (const tab of screen.getAllByRole("tab")) {
      expect(tab).toHaveAttribute("aria-controls", PAGE_PANEL_ID);
    }
  });
});
