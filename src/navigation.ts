// Page keys and the ids that tie the tab bar to the page panel. Kept out of
// Nav.tsx so that component files export only components (React Fast
// Refresh requirement, enforced by eslint-plugin-react-refresh).

export type PageKey = "dashboard" | "tickets" | "orders" | "team";

/** id of the element that holds the active page (the tab panel). */
export const PAGE_PANEL_ID = "main-content";

export function tabId(key: PageKey): string {
  return `nav-tab-${key}`;
}
