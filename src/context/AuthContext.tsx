import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AuthenticationError } from "../api/errors";
import type { HttpApi } from "../api/httpApi";
import { clearSession, loadSession, saveSession } from "../api/session";
import { onSessionExpired } from "../api/sessionEvents";
import type { CurrentUser } from "../types";

export type AuthState =
  /** No server configured: the in-memory store needs no sign-in. */
  | { status: "local" }
  | { status: "checking" }
  | { status: "signed-out"; notice: string | null }
  | { status: "signed-in"; user: CurrentUser };

interface AuthValue {
  state: AuthState;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Server mode only: rejects (e.g. ValidationError) if the current password is wrong. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

function initialState(api: HttpApi | null): AuthState {
  if (!api) return { status: "local" };
  return loadSession() ? { status: "checking" } : { status: "signed-out", notice: null };
}

export function AuthProvider({ api, children }: { api: HttpApi | null; children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => initialState(api));

  const endSession = useCallback((notice: string | null) => {
    clearSession();
    setState({ status: "signed-out", notice });
  }, []);

  // Confirm a stored session is still valid (the token may have expired, or
  // the account may have been removed or had its role changed).
  useEffect(() => {
    if (!api) return;
    const stored = loadSession();
    if (!stored) return;
    let cancelled = false;
    api
      .me()
      .then((user) => {
        if (cancelled) return;
        saveSession({ token: stored.token, user });
        setState({ status: "signed-in", user });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof AuthenticationError) {
          endSession("Your session has ended. Sign in again.");
        } else {
          // Server unreachable: carry on with the stored user; the data load
          // will show the connection problem and offer a retry.
          setState({ status: "signed-in", user: stored.user });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api, endSession]);

  useEffect(
    () => onSessionExpired(() => endSession("Your session has expired. Sign in again.")),
    [endSession]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!api) return;
      const { token, user } = await api.login(email, password);
      saveSession({ token, user });
      setState({ status: "signed-in", user });
    },
    [api]
  );

  const signOut = useCallback(() => endSession(null), [endSession]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!api) return;
      const { token, user } = await api.changePassword(currentPassword, newPassword);
      saveSession({ token, user });
      setState({ status: "signed-in", user });
    },
    [api]
  );

  const value = useMemo(
    () => ({ state, signIn, signOut, changePassword }),
    [state, signIn, signOut, changePassword]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
