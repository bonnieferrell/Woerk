import { useEffect, useState } from "react";

// Generic debounce hook. Delaying by `delayMs` avoids re-filtering (and
// re-rendering) the ticket table on every keystroke in the search box.
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
