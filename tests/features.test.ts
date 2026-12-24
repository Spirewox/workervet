// The candidate app's feature flags: shipped backends on, payments off unless named.
import { describe, expect, it } from "vitest";
import { FEATURES, parseFeatures, SHIPPED } from "../src/app/lib/features";

describe("feature flags", () => {
  it("turns on every shipped backend and keeps payments off by default", () => {
    const on = parseFeatures(undefined);
    SHIPPED.forEach((f) => expect(on.has(f)).toBe(true));
    expect(on.has("payments")).toBe(false);
    expect(SHIPPED).not.toContain("payments");
  });
  it("adds named flags, ignores unknown ones, and 'all' turns everything on", () => {
    expect(parseFeatures("payments, nonsense").has("payments")).toBe(true);
    expect(parseFeatures("all").size).toBe(Object.keys(FEATURES).length);
  });
});
