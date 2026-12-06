import { useEffect, useState } from "react";
import type { HttpApi } from "./api/httpApi";
import { AppDataProvider, useAppData } from "./context/AppDataContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { Nav } from "./components/Nav";
import { PAGE_PANEL_ID, tabId, type PageKey } from "./navigation";
import { LoadError } from "./components/LoadError";
import { ToastContainer } from "./components/ToastContainer";
import { Modal } from "./components/Modal";
import { ChangePasswordForm } from "./components/ChangePasswordForm";
import { useToast } from "./context/ToastContext";
import { DashboardPage } from "./pages/DashboardPage";
import { TicketsPage } from "./pages/TicketsPage";
import { OrdersPage } from "./pages/OrdersPage";
import { LoginPage } from "./pages/LoginPage";
import { TeamPage } from "./pages/TeamPage";
import { pageParams, readPage, replaceQuery } from "./utils/urlState";

function ActivePage({
  page,
  adminApi,
  currentUserId,
}: {
  page: PageKey;
  adminApi: HttpApi | null;
  currentUserId: number | null;
}) {
  switch (page) {
    case "dashboard":
      return <DashboardPage />;
    case "tickets":
      return <TicketsPage />;
    case "orders":
      return <OrdersPage />;
    case "team":
      return adminApi && currentUserId !== null ? (
        <TeamPage api={adminApi} currentUserId={currentUserId} />
      ) : (
        <DashboardPage />
      );
  }
}

function AppShell({ serverApi }: { serverApi: HttpApi | null }) {
  const { error, reload } = useAppData();
  const { state: auth, signOut, changePassword } = useAuth();
  const { showToast } = useToast();
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  // The Team tab exists only for admins signed in to the server.
  const adminApi =
    serverApi && auth.status === "signed-in" && auth.user.role === "admin" ? serverApi : null;
  const [requestedPage, setActivePage] = useState<PageKey>(() => readPage(window.location.search));
  const activePage: PageKey = requestedPage === "team" && !adminApi ? "dashboard" : requestedPage;

  // Keep the open tab in the URL so reloads and shared links land on it.
  useEffect(() => {
    replaceQuery(pageParams(activePage));
  }, [activePage]);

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
        showTeam={adminApi !== null}
        onChangePassword={auth.status === "signed-in" ? () => setIsPasswordOpen(true) : undefined}
      />
      {/* tabIndex -1 lets the skip link (and scripts) move focus here. */}
      <main id={PAGE_PANEL_ID} role="tabpanel" aria-labelledby={tabId(activePage)} tabIndex={-1}>
        {error ? (
          <LoadError message={error} onRetry={() => void reload()} />
        ) : (
          <ActivePage
            page={activePage}
            adminApi={adminApi}
            currentUserId={auth.status === "signed-in" ? auth.user.id : null}
          />
        )}
      </main>
      <Modal
        title="Change password"
        isOpen={isPasswordOpen}
        onClose={() => setIsPasswordOpen(false)}
      >
        <ChangePasswordForm
          onCancel={() => setIsPasswordOpen(false)}
          onSubmit={async (current, next) => {
            await changePassword(current, next);
            setIsPasswordOpen(false);
            showToast("Password changed. Your other sessions have been signed out.");
          }}
        />
      </Modal>
      <ToastContainer />
    </>
  );
}

/** Shows the sign-in page in server mode until there is a valid session. */
function AuthGate({ serverApi }: { serverApi: HttpApi | null }) {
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
          <AppShell serverApi={serverApi} />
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
        <AuthGate serverApi={serverApi} />
      </ToastProvider>
    </AuthProvider>
  );
}
