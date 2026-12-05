import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { AppDataProvider } from "../context/AppDataContext";
import { ToastProvider } from "../context/ToastContext";

// Wraps ui with the same providers App.tsx uses, so component and page
// tests exercise real context wiring instead of mocked-out state.
export function renderWithProviders(ui: ReactElement) {
  return render(
    <AppDataProvider>
      <ToastProvider>{ui}</ToastProvider>
    </AppDataProvider>
  );
}
