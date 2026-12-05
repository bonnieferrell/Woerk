import { useCallback, useMemo, useState } from "react";

// Tracks a set of selected row ids independently of whatever subset of rows
// is currently visible. This is what lets a selection survive filtering:
// the selection is never derived from the visible rows, so filtering never
// has a reason to clear it. Selected ids that scroll out of the current
// filtered view stay selected; toggling "select all" only ever affects the
// ids that are currently visible.
export function useSelection<T extends string>() {
  const [selected, setSelected] = useState<Set<T>>(new Set());

  const toggle = useCallback((id: T) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectAllVisible = useCallback((visibleIds: T[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      visibleIds.forEach((id) => next.add(id));
      return next;
    });
  }, []);

  const deselectAllVisible = useCallback((visibleIds: T[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      visibleIds.forEach((id) => next.delete(id));
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);

  const isSelected = useCallback((id: T) => selected.has(id), [selected]);

  const allVisibleSelected = useCallback(
    (visibleIds: T[]) => visibleIds.length > 0 && visibleIds.every((id) => selected.has(id)),
    [selected]
  );

  const count = useMemo(() => selected.size, [selected]);

  return {
    selectedIds: selected,
    toggle,
    selectAllVisible,
    deselectAllVisible,
    clear,
    isSelected,
    allVisibleSelected,
    count,
  };
}
