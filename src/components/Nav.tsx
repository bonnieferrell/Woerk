import type { KeyboardEvent } from "react";
import { classNames } from "../utils/classNames";

export type PageKey = "dashboard" | "tickets" | "orders";

const TABS: { key: PageKey; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "tickets", label: "Tickets" },
  { key: "orders", label: "Orders" },
];

interface NavProps {
  activePage: PageKey;
  onChange: (page: PageKey) => void;
}

export function Nav({ activePage, onChange }: NavProps) {
  function handleKeyDown(event: KeyboardEvent, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + direction + TABS.length) % TABS.length;
    onChange(TABS[nextIndex].key);
  }

  return (
    <nav className="app-nav" aria-label="Main">
      <span className="app-nav__brand">OpsDesk</span>
      <div role="tablist" aria-label="Sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activePage === tab.key}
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
