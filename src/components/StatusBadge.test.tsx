import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("renders a text label, not just a color", () => {
    render(<StatusBadge status="resolved" />);
    expect(screen.getByText("Resolved")).toBeInTheDocument();
  });

  it("hides the decorative symbol from assistive tech", () => {
    render(<StatusBadge status="open" />);
    const symbol = screen.getByText("○");
    expect(symbol).toHaveAttribute("aria-hidden", "true");
  });

  it("renders distinct labels for ticket and order statuses that share a name space", () => {
    const { rerender } = render(<StatusBadge status="processing" />);
    expect(screen.getByText("Processing")).toBeInTheDocument();

    rerender(<StatusBadge status="in_progress" />);
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });
});
