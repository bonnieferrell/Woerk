import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOAST_DURATION_MS, ToastProvider, useToast } from "./ToastContext";

const wrapper = ({ children }: { children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

describe("ToastContext", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a toast and removes it after the timeout", () => {
    const { result } = renderHook(() => useToast(), { wrapper });

    act(() => result.current.showToast("Saved"));
    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0]).toMatchObject({ text: "Saved", tone: "success" });

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS);
    });
    expect(result.current.toasts).toHaveLength(0);
  });

  it("can dismiss a toast early", () => {
    const { result } = renderHook(() => useToast(), { wrapper });

    act(() => result.current.showToast("Failed", "error"));
    const id = result.current.toasts[0].id;
    act(() => result.current.dismissToast(id));

    expect(result.current.toasts).toHaveLength(0);
  });

  it("keeps a stable context value between unrelated re-renders", () => {
    const { result, rerender } = renderHook(() => useToast(), { wrapper });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it("clears pending timers on unmount", () => {
    const { result, unmount } = renderHook(() => useToast(), { wrapper });
    act(() => result.current.showToast("Saved"));

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
