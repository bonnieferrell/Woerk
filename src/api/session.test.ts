import { describe, expect, it } from "vitest";
import { clearSession, loadSession, saveSession, type Session } from "./session";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

const session: Session = {
  token: "abc",
  user: { id: 1, email: "ana@example.com", name: "Ana", role: "agent" },
};

describe("session storage", () => {
  it("round-trips a session and clears it", () => {
    const store = memoryStorage();
    expect(loadSession(store)).toBeNull();
    saveSession(session, store);
    expect(loadSession(store)).toEqual(session);
    clearSession(store);
    expect(loadSession(store)).toBeNull();
  });

  it("ignores corrupt or tampered data", () => {
    const store = memoryStorage();
    store.setItem("opsdesk.session", "{not json");
    expect(loadSession(store)).toBeNull();
    store.setItem("opsdesk.session", JSON.stringify({ token: "x", user: { id: 1, role: "root" } }));
    expect(loadSession(store)).toBeNull();
  });

  it("copes with storage being unavailable", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    } as unknown as Storage;
    expect(loadSession(broken)).toBeNull();
    expect(() => saveSession(session, broken)).not.toThrow();
    expect(() => clearSession(broken)).not.toThrow();
    expect(loadSession(null)).toBeNull();
  });
});
