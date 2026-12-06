import type { CurrentUser } from "../types";

/** A signed-in session as kept in the browser. */
export interface Session {
  token: string;
  user: CurrentUser;
}

const KEY = "opsdesk.session";

// sessionStorage, not localStorage: the token is forgotten when the tab closes,
// which limits how long a stolen or forgotten session stays usable.
function storage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null; // e.g. storage disabled by browser privacy settings
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const user = v.user as Record<string, unknown> | undefined;
  return (
    typeof v.token === "string" &&
    typeof user === "object" &&
    user !== null &&
    typeof user.id === "number" &&
    typeof user.name === "string" &&
    (user.role === "agent" || user.role === "admin")
  );
}

export function loadSession(store: Storage | null = storage()): Session | null {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session, store: Storage | null = storage()): void {
  try {
    store?.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage full or unavailable: the session simply lasts until reload.
  }
}

export function clearSession(store: Storage | null = storage()): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
