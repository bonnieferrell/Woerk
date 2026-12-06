import { describe, expect, it } from "vitest";
import { apiOrigin, contentSecurityPolicy } from "./csp";

describe("apiOrigin", () => {
  it("is null for same-origin configurations", () => {
    expect(apiOrigin(undefined)).toBeNull();
    expect(apiOrigin("")).toBeNull();
    expect(apiOrigin("/")).toBeNull();
    expect(apiOrigin("/backend")).toBeNull();
  });

  it("extracts the origin of an absolute URL", () => {
    expect(apiOrigin(" https://api.example.com/v1/ ")).toBe("https://api.example.com");
    expect(apiOrigin("http://localhost:5000")).toBe("http://localhost:5000");
  });
});

describe("contentSecurityPolicy", () => {
  it("locks everything to the page's own origin by default", () => {
    const policy = contentSecurityPolicy(null);
    expect(policy).toMatch(/default-src 'self'/);
    expect(policy).toMatch(/script-src 'self';/);
    expect(policy).toMatch(/connect-src 'self';/);
    expect(policy).toMatch(/object-src 'none'/);
    expect(policy).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  it("additionally allows API requests to a separate API origin", () => {
    expect(contentSecurityPolicy("https://api.example.com")).toMatch(
      /connect-src 'self' https:\/\/api\.example\.com;/
    );
  });
});
