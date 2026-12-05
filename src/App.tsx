import { useState } from "react";
import { AppDataProvider } from "./context/AppDataContext";
import { ToastProvider } from "./context/ToastContext";
import { Nav, PAGE_PANEL_ID, tabId, type PageKey } from "./components/Nav";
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

export default function App() {
  const [activePage, setActivePage] = useState<PageKey>("dashboard");

  return (
    <AppDataProvider>
      <ToastProvider>
        <Nav activePage={activePage} onChange={setActivePage} />
        <main id={PAGE_PANEL_ID} role="tabpanel" aria-labelledby={tabId(activePage)}>
          <ActivePage page={activePage} />
        </main>
        <ToastContainer />
      </ToastProvider>
    </AppDataProvider>
  );
}
