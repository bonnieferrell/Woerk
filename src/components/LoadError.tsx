interface LoadErrorProps {
  message: string;
  onRetry: () => void;
}

// Shown in place of the active page when tickets and orders could not be
// loaded. Without it a failed load left an empty page and no explanation.
export function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <div className="page load-error" role="alert">
      <h1>Could not load data</h1>
      <p>{message}</p>
      <button type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
