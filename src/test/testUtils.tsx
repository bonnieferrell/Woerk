import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { AppDataProvider } from "../context/AppDataContext";
import { ToastProvider } from "../context/ToastContext";
import { ToastContainer } from "../components/ToastContainer";

// Wraps ui with the same providers App.tsx uses (plus the toast outlet), so
// component and page tests exercise real context wiring instead of
// mocked-out state, and can assert on the toasts their actions produce.
export function renderWithProviders(ui: ReactElement) {
  return render(
    <AppDataProvider>
      <ToastProvider>
        {ui}
        <ToastContainer />
      </ToastProvider>
    </AppDataProvider>
  );
}
