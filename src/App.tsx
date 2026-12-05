import { useState } from "react";
import { AppDataProvider, useAppData } from "./context/AppDataContext";
import { ToastProvider } from "./context/ToastContext";
import { Nav } from "./components/Nav";
import { PAGE_PANEL_ID, tabId, type PageKey } from "./navigation";
import { LoadError } from "./components/LoadError";
import { ToastContainer } from "./components/ToastContainer";
import { DashboardPage } from "./pages/DashboardPage";
import { TicketsPage } from "./pages/TicketsPage";
import { OrdersPage } from "./pages/OrdersPage";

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
  const [activePage, setActivePage] = useState<PageKey>("dashboard");
  const { error, reload } = useAppData();

  return (
    <>
      <a className="skip-link" href={`#${PAGE_PANEL_ID}`}>
        Skip to main content
      </a>
      <Nav activePage={activePage} onChange={setActivePage} />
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

export default function App() {
  return (
    <AppDataProvider>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </AppDataProvider>
  );
}
