import type { KeyboardEvent } from "react";

/**
 * Keyboard handler for a clickable table row: Enter or Space activates it.
 *
 * Keys pressed inside a control in the row (e.g. its selection checkbox)
 * bubble up to the row too. Those must be left alone, otherwise Space opens
 * the row and its preventDefault stops the checkbox from toggling.
 */
export function activateRowOnKey(event: KeyboardEvent<HTMLElement>, activate: () => void): void {
  if (event.target !== event.currentTarget) return;
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    activate();
  }
}
