import { describe, expect, it } from "vitest";
import {
  BASE_BANNED_TERMS,
  buildBannedTerms,
  escapeRegex,
  stripBanned,
} from "./banned-terms.js";

describe("topic-research banned-terms", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeRegex("a+b")).toBe("a\\+b");
  });

  it("buildBannedTerms includes product name tokens", () => {
    const banned = buildBannedTerms("Acme Labs");
    expect(banned).toContain("acme");
    expect(banned).toContain("labs");
    expect(banned).toContain("linkedin");
  });

  it("stripBanned removes whole words only", () => {
    const banned = buildBannedTerms();
    expect(stripBanned("great linkedin tips", banned)).toBe("great tips");
    expect(stripBanned("  tweet   thread  ", banned)).toBe("");
    expect(stripBanned("", banned)).toBe("");
  });

  it("skips very short product-name tokens", () => {
    const banned = buildBannedTerms("AI Labs");
    expect(banned).not.toContain("ai");
    expect(banned).toContain("labs");
  });

  it("BASE_BANNED_TERMS includes social platforms", () => {
    expect(BASE_BANNED_TERMS).toContain("instagram");
  });

  it("stripBanned returns empty input unchanged", () => {
    expect(stripBanned("", buildBannedTerms())).toBe("");
  });

  it("buildBannedTerms ignores blank product names and short tokens", () => {
    expect(buildBannedTerms("   ").length).toBeGreaterThan(0);
    expect(buildBannedTerms("Acme Labs")).toContain("labs");
    expect(buildBannedTerms("A B")).not.toContain("a");
    expect(buildBannedTerms("A B")).not.toContain("b");
  });
});
