const UNKNOWN = "Unknown";
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return UNKNOWN;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function compactDuration(ms: number): string {
  if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)}m`;
  if (ms < DAY_MS) return `${Math.floor(ms / HOUR_MS)}h`;
  return `${Math.floor(ms / DAY_MS)}d`;
}

/**
 * Short relative time such as "5m ago", "3d ago" or "in 2h".
 *
 * `now` is injectable so callers and tests get deterministic output. Anything
 * within a minute either side of `now` (including small clock skew between a
 * server and the browser) reads as "just now" instead of "0m ago" or a
 * negative duration.
 */
export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return UNKNOWN;

  const diffMs = now - then;
  if (Math.abs(diffMs) < MINUTE_MS) return "just now";
  return diffMs > 0 ? `${compactDuration(diffMs)} ago` : `in ${compactDuration(-diffMs)}`;
}
