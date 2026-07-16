import { describe, it, expect } from "vitest";
import {
  BASE_BANNED_TERMS,
  escapeRegex,
  buildBannedTerms,
  stripBanned,
  normalizeSearchQuery,
  buildFallbackSearchQueries,
} from "./topic-research.js";

describe("topic-research helpers", () => {
  it("escapeRegex escapes regex metacharacters", () => {
    const raw = "a.b*c+d?";
    const escaped = escapeRegex(raw);
    const re = new RegExp(escaped);
    expect(re.test(raw)).toBe(true);
  });

  it("buildBannedTerms includes base terms and product name tokens", () => {
    const terms = buildBannedTerms("Acme Brand OS");
    expect(terms).toEqual(
      expect.arrayContaining([
        ..."acme brand os".split(" ").filter((p) => p.length > 2),
      ])
    );
    // BASE_BANNED_TERMS should always be a subset
    BASE_BANNED_TERMS.forEach((t) => expect(terms).toContain(t.toLowerCase()));
  });

  it("stripBanned removes words and collapses whitespace", () => {
    const text = "This LinkedIn post template is about Acme.";
    const banned = buildBannedTerms("Acme");
    const result = stripBanned(text, banned);
    expect(result.toLowerCase()).not.toContain("linkedin");
    expect(result.toLowerCase()).not.toContain("template");
    expect(result.toLowerCase()).not.toContain("acme");
    expect(result).not.toMatch(/\s{2,}/);
  });

  it("normalizeSearchQuery trims and rewrites verbose fragments", () => {
    const raw =
      "someone who wants to understand dispersed research and operational documents in regulated mid market and SMB companies";
    const result = normalizeSearchQuery(raw);
    expect(result).not.toMatch(/someone who wants to/i);
    expect(result).toContain("research documents");
    expect(result).toContain("regulated companies");
    expect(result).not.toMatch(/\s{2,}/);
  });

  it("buildFallbackSearchQueries derives a mix of trend and dork queries", () => {
    const queries = buildFallbackSearchQueries(
      "founders of B2B SaaS tools",
      "help them clarify positioning",
      ["b2b positioning", "founder led sales"],
      "Acme Brand OS",
      ["Competitor One", "Competitor Two"]
    );

    expect(queries.length).toBeGreaterThan(0);
    expect(queries.length).toBeLessThanOrEqual(10);
    expect(queries.join(" ")).not.toContain("Acme");
    expect(
      queries.some((q) => q.includes("trends") || q.includes("pain points"))
    ).toBe(true);
    expect(queries.some((q) => q.includes("site:reddit.com"))).toBe(true);
  });
});
