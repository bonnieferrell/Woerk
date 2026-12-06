import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import type { HttpApi } from "../api/httpApi";
import { AppDataProvider } from "../context/AppDataContext";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../context/ToastContext";
import { ToastContainer } from "../components/ToastContainer";

// Wraps ui with the same providers App.tsx uses (plus the toast outlet), so
// component and page tests exercise real context wiring instead of
// mocked-out state, and can assert on the toasts their actions produce.
// Without serverApi the auth context is in local mode (no sign-in), as in
// the app without VITE_API_URL.
export function renderWithProviders(ui: ReactElement, options: { serverApi?: HttpApi } = {}) {
  return render(
    <AuthProvider api={options.serverApi ?? null}>
      <ToastProvider>
        <AppDataProvider>
          {ui}
          <ToastContainer />
        </AppDataProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
