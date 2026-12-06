import { describe, expect, it } from "vitest";
import { formatDate, formatRelativeTime } from "./formatDate";

const NOW = Date.parse("2026-06-15T12:00:00.000Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatRelativeTime", () => {
  it("says 'just now' for anything under a minute old", () => {
    expect(formatRelativeTime(ago(0), NOW)).toBe("just now");
    expect(formatRelativeTime(ago(59_000), NOW)).toBe("just now");
  });

  it("uses whole minutes, hours and days, rounding down", () => {
    expect(formatRelativeTime(ago(5 * MIN), NOW)).toBe("5m ago");
    expect(formatRelativeTime(ago(59 * MIN + 59_000), NOW)).toBe("59m ago");
    expect(formatRelativeTime(ago(HOUR), NOW)).toBe("1h ago");
    expect(formatRelativeTime(ago(23 * HOUR + 59 * MIN), NOW)).toBe("23h ago");
    expect(formatRelativeTime(ago(DAY), NOW)).toBe("1d ago");
    expect(formatRelativeTime(ago(40 * DAY), NOW)).toBe("40d ago");
  });

  it("never renders a negative duration for timestamps in the future", () => {
    expect(formatRelativeTime(ago(-30_000), NOW)).toBe("just now");
    expect(formatRelativeTime(ago(-4 * DAY), NOW)).toBe("in 4d");
    expect(formatRelativeTime(ago(-2 * HOUR), NOW)).toBe("in 2h");
  });

  it("handles unparseable input without printing NaN", () => {
    expect(formatRelativeTime("not a date", NOW)).toBe("Unknown");
  });
});

describe("formatDate", () => {
  it("formats a valid ISO timestamp with year, month and day", () => {
    const text = formatDate("2026-06-15T12:00:00.000Z");
    expect(text).toMatch(/2026/);
    expect(text).toMatch(/15/);
  });

  it("returns 'Unknown' instead of 'Invalid Date'", () => {
    expect(formatDate("garbage")).toBe("Unknown");
  });
});
