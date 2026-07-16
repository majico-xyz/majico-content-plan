import { describe, expect, it } from "vitest";
import { normalizeSearchQuery } from "./normalize-search-query.js";

describe("normalizeSearchQuery", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeSearchQuery("  foo   bar  ")).toBe("foo bar");
  });

  it("strips sentence fragment prefixes", () => {
    expect(normalizeSearchQuery("is hired to launch brands")).toBe(
      "launch brands"
    );
    expect(normalizeSearchQuery("people who need better onboarding")).toBe(
      "need better onboarding"
    );
  });

  it("shortens verbose phrases", () => {
    expect(
      normalizeSearchQuery("dispersed research and operational documents")
    ).toBe("research documents");
  });
});
