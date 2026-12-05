import { useToast } from "../context/ToastContext";
import { classNames } from "../utils/classNames";

export function ToastContainer() {
  const { toasts } = useToast();

  return (
    <div className="toast-container" aria-live="polite" role="status">
      {toasts.map((toast) => (
        <div key={toast.id} className={classNames("toast", `toast--${toast.tone}`)}>
          {toast.text}
        </div>
      ))}
    </div>
  );
}
