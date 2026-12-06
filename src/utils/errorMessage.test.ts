import { describe, expect, it } from "vitest";
import { errorMessage } from "./errorMessage";

describe("errorMessage", () => {
  it("uses an Error's message", () => {
    expect(errorMessage(new Error("Order ORD-1 not found"))).toBe("Order ORD-1 not found");
  });

  it("accepts a thrown string", () => {
    expect(errorMessage("timeout")).toBe("timeout");
  });

  it("falls back for empty messages and non-error values", () => {
    expect(errorMessage(new Error(""))).toBe("Something went wrong.");
    expect(errorMessage(undefined)).toBe("Something went wrong.");
    expect(errorMessage({ code: 500 }, "Request failed.")).toBe("Request failed.");
  });
});
