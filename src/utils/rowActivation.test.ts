import type { KeyboardEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { activateRowOnKey } from "./rowActivation";

function keyEvent(key: string, fromChild = false) {
  const row = {} as HTMLElement;
  const event = {
    key,
    currentTarget: row,
    target: fromChild ? ({} as HTMLElement) : row,
    preventDefault: vi.fn(),
  };
  return event as unknown as KeyboardEvent<HTMLElement> & { preventDefault: () => void };
}

describe("activateRowOnKey", () => {
  it("activates on Enter and Space pressed on the row itself", () => {
    for (const key of ["Enter", " "]) {
      const activate = vi.fn();
      const event = keyEvent(key);
      activateRowOnKey(event, activate);
      expect(activate).toHaveBeenCalledTimes(1);
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
    }
  });

  it("ignores other keys", () => {
    const activate = vi.fn();
    const event = keyEvent("a");
    activateRowOnKey(event, activate);
    expect(activate).toHaveBeenCalledTimes(0);
    expect(event.preventDefault).toHaveBeenCalledTimes(0);
  });

  it("leaves keys from controls inside the row alone (no activation, no preventDefault)", () => {
    const activate = vi.fn();
    const event = keyEvent(" ", true);
    activateRowOnKey(event, activate);
    expect(activate).toHaveBeenCalledTimes(0);
    expect(event.preventDefault).toHaveBeenCalledTimes(0);
  });
});
