import { useState, type FormEvent } from "react";
import { errorMessage } from "../utils/errorMessage";

const MIN_LENGTH = 10;

interface ChangePasswordFormProps {
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
  onCancel: () => void;
}

export function ChangePasswordForm({ onSubmit, onCancel }: ChangePasswordFormProps) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function validate(): string | null {
    if (!current) return "Enter your current password.";
    if (next.length < MIN_LENGTH)
      return `The new password needs at least ${MIN_LENGTH} characters.`;
    if (next === current) return "The new password must be different from the current one.";
    if (next !== confirm) return "The two new passwords do not match.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSubmit(current, next);
    } catch (submitError) {
      setError(errorMessage(submitError, "Could not change the password."));
      setCurrent("");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
      <div className="field">
        <label htmlFor="current-password">Current password</label>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_LENGTH}
          aria-describedby="new-password-hint"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
        />
        <p id="new-password-hint" className="field-hint">
          At least {MIN_LENGTH} characters. Your other sessions will be signed out.
        </p>
      </div>
      <div className="field">
        <label htmlFor="confirm-password">Repeat new password</label>
        <input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}
