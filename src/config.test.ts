import { describe, expect, it } from "vitest";
import { readApiBaseUrl } from "./config";

describe("readApiBaseUrl", () => {
  it("returns null when unset or blank, so the in-memory store is used", () => {
    expect(readApiBaseUrl({})).toBeNull();
    expect(readApiBaseUrl({ VITE_API_URL: "  " })).toBeNull();
  });

  it("returns the trimmed URL when set", () => {
    expect(readApiBaseUrl({ VITE_API_URL: " http://localhost:5000 " })).toBe(
      "http://localhost:5000"
    );
    expect(readApiBaseUrl({ VITE_API_URL: "/" })).toBe("/");
  });
});
