import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useSelection } from "./useSelection";

describe("useSelection", () => {
  it("toggles an id in and out of the selection", () => {
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.toggle("a"));
    expect(result.current.isSelected("a")).toBe(true);
    expect(result.current.count).toBe(1);

    act(() => result.current.toggle("a"));
    expect(result.current.isSelected("a")).toBe(false);
    expect(result.current.count).toBe(0);
  });

  it("selectAllVisible only affects the given ids", () => {
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.selectAllVisible(["a", "b"]));
    expect(result.current.count).toBe(2);
    expect(result.current.isSelected("a")).toBe(true);
    expect(result.current.isSelected("c")).toBe(false);
  });

  it("keeps a selected id selected after it falls outside the visible set", () => {
    // This is the core behavior the table relies on: selecting a row and
    // then filtering it out of view must not clear its selection.
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.toggle("a"));
    act(() => result.current.selectAllVisible(["b", "c"])); // "a" is no longer "visible"

    expect(result.current.isSelected("a")).toBe(true);
    expect(result.current.count).toBe(3);
  });

  it("deselectAllVisible only clears the given ids, not the whole selection", () => {
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.selectAllVisible(["a", "b", "c"]));
    act(() => result.current.deselectAllVisible(["b"]));

    expect(result.current.isSelected("a")).toBe(true);
    expect(result.current.isSelected("b")).toBe(false);
    expect(result.current.isSelected("c")).toBe(true);
  });

  it("allVisibleSelected is true only when every visible id is selected", () => {
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.toggle("a"));
    expect(result.current.allVisibleSelected(["a", "b"])).toBe(false);

    act(() => result.current.toggle("b"));
    expect(result.current.allVisibleSelected(["a", "b"])).toBe(true);
  });

  it("clear empties the entire selection", () => {
    const { result } = renderHook(() => useSelection<string>());

    act(() => result.current.selectAllVisible(["a", "b", "c"]));
    act(() => result.current.clear());

    expect(result.current.count).toBe(0);
  });
});
