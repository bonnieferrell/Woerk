import { useRef, type KeyboardEvent } from "react";
import { classNames } from "../utils/classNames";

export type PageKey = "dashboard" | "tickets" | "orders";

const TABS: { key: PageKey; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "tickets", label: "Tickets" },
  { key: "orders", label: "Orders" },
];

/** id of the element that holds the active page (the tab panel). */
export const PAGE_PANEL_ID = "main-content";

export function tabId(key: PageKey): string {
  return `nav-tab-${key}`;
}

interface NavProps {
  activePage: PageKey;
  onChange: (page: PageKey) => void;
}

export function Nav({ activePage, onChange }: NavProps) {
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
    </nav>
  );
}
