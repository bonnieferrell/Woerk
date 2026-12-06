import { useRef, type KeyboardEvent } from "react";
import { classNames } from "../utils/classNames";
import { PAGE_PANEL_ID, tabId, type PageKey } from "../navigation";

const BASE_TABS: { key: PageKey; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "tickets", label: "Tickets" },
  { key: "orders", label: "Orders" },
];
const TEAM_TAB = { key: "team" as const, label: "Team" };

interface NavProps {
  activePage: PageKey;
  onChange: (page: PageKey) => void;
  /** The signed-in user's name, when signed in to the server. */
  userName?: string | null;
  onSignOut?: () => void;
  /** Show the admin-only Team tab. */
  showTeam?: boolean;
  onChangePassword?: () => void;
}

export function Nav({
  activePage,
  onChange,
  userName = null,
  onSignOut,
  showTeam = false,
  onChangePassword,
}: NavProps) {
  const TABS = showTeam ? [...BASE_TABS, TEAM_TAB] : BASE_TABS;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Roving tabindex (WAI-ARIA tabs pattern): only the active tab is in the
  // tab order, and the arrow keys move both selection AND focus. Moving
  // selection alone (as before) left focus on the previous tab, so a second
  // ArrowRight started from the old position and the last tab was
  // unreachable from the keyboard.
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % TABS.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + TABS.length) % TABS.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = TABS.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    onChange(TABS[nextIndex].key);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <nav className="app-nav" aria-label="Main">
      <span className="app-nav__brand">OpsDesk</span>
      <div role="tablist" aria-label="Sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            id={tabId(tab.key)}
            type="button"
            role="tab"
            aria-selected={activePage === tab.key}
            aria-controls={PAGE_PANEL_ID}
            tabIndex={activePage === tab.key ? 0 : -1}
            className={classNames("nav-tab", activePage === tab.key && "nav-tab--active")}
            onClick={() => onChange(tab.key)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {userName && onSignOut && (
        <div className="app-nav__user">
          <span>
            Signed in as <strong>{userName}</strong>
          </span>
          {onChangePassword && (
            <button type="button" onClick={onChangePassword}>
              Change password
            </button>
          )}
          <button type="button" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      )}
    </nav>
  );
}
