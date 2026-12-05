import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ToastProvider, useToast } from "../context/ToastContext";
import { ToastContainer } from "./ToastContainer";

function Emit({ text, tone }: { text: string; tone: "success" | "error" }) {
  const { showToast } = useToast();
  useEffect(() => {
    showToast(text, tone);
  }, [showToast, text, tone]);
  return null;
}

function renderToasts(...toasts: Array<{ text: string; tone: "success" | "error" }>) {
  return render(
    <ToastProvider>
      {toasts.map((t) => (
        <Emit key={t.text} {...t} />
      ))}
      <ToastContainer />
    </ToastProvider>
  );
}

describe("ToastContainer", () => {
  it("announces confirmations politely and errors as alerts", async () => {
    renderToasts({ text: "Saved", tone: "success" }, { text: "Failed", tone: "error" });

    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Failed");
    expect(alert).not.toHaveTextContent("Saved");
  });

  it("lets the user dismiss a toast", async () => {
    const user = userEvent.setup();
    renderToasts({ text: "Saved", tone: "success" });

    await screen.findByText("Saved");
    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });
});
