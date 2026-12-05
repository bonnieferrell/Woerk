import { useState } from "react";
import { AppDataProvider, useAppData } from "./context/AppDataContext";
import { ToastProvider } from "./context/ToastContext";
import { Nav, PAGE_PANEL_ID, tabId, type PageKey } from "./components/Nav";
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
      <Nav activePage={activePage} onChange={setActivePage} />
      <main id={PAGE_PANEL_ID} role="tabpanel" aria-labelledby={tabId(activePage)}>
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
