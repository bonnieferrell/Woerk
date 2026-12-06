import { useEffect, useState } from "react";
import type { HttpApi } from "./api/httpApi";
import { AppDataProvider, useAppData } from "./context/AppDataContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { Nav } from "./components/Nav";
import { PAGE_PANEL_ID, tabId, type PageKey } from "./navigation";
import { LoadError } from "./components/LoadError";
import { ToastContainer } from "./components/ToastContainer";
import { DashboardPage } from "./pages/DashboardPage";
import { TicketsPage } from "./pages/TicketsPage";
import { OrdersPage } from "./pages/OrdersPage";
import { LoginPage } from "./pages/LoginPage";
import { pageParams, readPage, replaceQuery } from "./utils/urlState";

function ActivePage({ page }: { page: PageKey }) {
  switch (page) {
    case "dashboard":
      return <DashboardPage />;
    case "tickets":
      return <TicketsPage />;
    case "orders":
      return <OrdersPage />;
  }
}

function AppShell() {
  const [activePage, setActivePage] = useState<PageKey>(() => readPage(window.location.search));

  // Keep the open tab in the URL so reloads and shared links land on it.
  useEffect(() => {
    replaceQuery(pageParams(activePage));
  }, [activePage]);
  const { error, reload } = useAppData();
  const { state: auth, signOut } = useAuth();

  return (
    <>
      <a className="skip-link" href={`#${PAGE_PANEL_ID}`}>
        Skip to main content
      </a>
      <Nav
        activePage={activePage}
        onChange={setActivePage}
        userName={auth.status === "signed-in" ? auth.user.name : null}
        onSignOut={signOut}
      />
      {/* tabIndex -1 lets the skip link (and scripts) move focus here. */}
      <main id={PAGE_PANEL_ID} role="tabpanel" aria-labelledby={tabId(activePage)} tabIndex={-1}>
        {error ? (
          <LoadError message={error} onRetry={() => void reload()} />
        ) : (
          <ActivePage page={activePage} />
        )}
      </main>
      <ToastContainer />
    </>
  );
}

/** Shows the sign-in page in server mode until there is a valid session. */
function AuthGate() {
  const { state } = useAuth();
  switch (state.status) {
    case "checking":
      return (
        <p className="page" aria-live="polite">
          Checking your session&hellip;
        </p>
      );
    case "signed-out":
      return <LoginPage notice={state.notice} />;
    case "local":
    case "signed-in":
      // Keyed by user so signing in as someone else starts from fresh data.
      return (
        <AppDataProvider key={state.status === "signed-in" ? state.user.id : "local"}>
          <AppShell />
        </AppDataProvider>
      );
  }
}

interface AppProps {
  /** The Flask API client when VITE_API_URL is set; null for the in-memory store. */
  serverApi?: HttpApi | null;
}

export default function App({ serverApi = null }: AppProps) {
  return (
    <AuthProvider api={serverApi}>
      <ToastProvider>
        <AuthGate />
      </ToastProvider>
    </AuthProvider>
  );
}
