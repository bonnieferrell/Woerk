import { useEffect, useId, useState, type FormEvent } from "react";
import type { HttpApi } from "../api/httpApi";
import { useToast } from "../context/ToastContext";
import type { CurrentUser, Role } from "../types";
import { errorMessage } from "../utils/errorMessage";
import { LIMITS, isValidEmail } from "../utils/validation";

const MIN_PASSWORD_LENGTH = 10;
const ROLE_LABELS: Record<Role, string> = { agent: "Agent", admin: "Admin" };

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready" };

/** Admin-only: who can sign in, and a form to add someone. */
export function TeamPage({ api }: { api: HttpApi }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const formErrorId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: "loading" });
    api
      .listUsers()
      .then((list) => {
        if (cancelled) return;
        setUsers(list);
        setLoad({ state: "ready" });
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoad({ state: "error", message: errorMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey]);

  function validate(): string | null {
    if (!name.trim()) return "Name is required.";
    if (name.trim().length > LIMITS.customerNameMaxLength) {
      return `Name must be at most ${LIMITS.customerNameMaxLength} characters.`;
    }
    if (!isValidEmail(email.trim())) return "Enter a valid email address.";
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `Passwords need at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const problem = validate();
    if (problem) {
      setFormError(problem);
      return;
    }
    setFormError(null);
    setIsSaving(true);
    try {
      const created = await api.createUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      setUsers((prev) =>
        [...prev, created].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
        )
      );
      setName("");
      setEmail("");
      setPassword("");
      setRole("agent");
      showToast(`${created.name} can now sign in as ${ROLE_LABELS[created.role].toLowerCase()}.`);
    } catch (error) {
      setFormError(errorMessage(error, "Could not add the user."));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="page">
      <h1>Team</h1>

      <section aria-labelledby="team-members-heading">
        <h2 id="team-members-heading">People who can sign in</h2>
        {load.state === "loading" && <p aria-live="polite">Loading team&hellip;</p>}
        {load.state === "error" && (
          <div role="alert">
            <p>Could not load the team: {load.message}</p>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}
        {load.state === "ready" && (
          <table className="ticket-table">
            <caption className="visually-hidden">Team members</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{ROLE_LABELS[user.role]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="add-member-heading" className="team-form-section">
        <h2 id="add-member-heading">Add someone</h2>
        <form className="team-form" onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
          <div className="field">
            <label htmlFor="team-name">Name</label>
            <input
              id="team-name"
              value={name}
              autoComplete="off"
              maxLength={LIMITS.customerNameMaxLength}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="team-email">Email</label>
            <input
              id="team-email"
              type="email"
              value={email}
              autoComplete="off"
              maxLength={LIMITS.emailMaxLength}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="team-password">Temporary password</label>
            <input
              id="team-password"
              type="password"
              value={password}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              aria-describedby="team-password-hint"
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p id="team-password-hint" className="field-hint">
              At least {MIN_PASSWORD_LENGTH} characters. Share it privately.
            </p>
          </div>
          <div className="field">
            <label htmlFor="team-role">Role</label>
            <select id="team-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="agent">Agent</option>
              <option value="admin">Admin (can add people and delete tickets)</option>
            </select>
          </div>
          {formError && (
            <p id={formErrorId} className="form-error" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" disabled={isSaving}>
            {isSaving ? "Adding…" : "Add to team"}
          </button>
        </form>
      </section>
    </div>
  );
}
