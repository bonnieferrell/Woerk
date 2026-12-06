import { useToast, type ToastMessage } from "../context/ToastContext";
import { classNames } from "../utils/classNames";

function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: number) => void }) {
  return (
    <div className={classNames("toast", `toast--${toast.tone}`)}>
      <span>{toast.text}</span>
      <button
        type="button"
        className="toast__dismiss"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        ✕
      </button>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const successes = toasts.filter((t) => t.tone === "success");
  const errors = toasts.filter((t) => t.tone === "error");

  return (
    <div className="toast-container">
      {/* Confirmations are announced politely, after whatever is being read. */}
      <div role="status" aria-live="polite" className="toast-region">
        {successes.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
      {/* Failures interrupt: each error toast is its own alert. */}
      <div className="toast-region">
        {errors.map((toast) => (
          <div key={toast.id} role="alert">
            <Toast toast={toast} onDismiss={dismissToast} />
          </div>
        ))}
      </div>
    </div>
  );
}
