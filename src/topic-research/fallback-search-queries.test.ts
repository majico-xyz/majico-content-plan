import { describe, expect, it } from "vitest";
import { buildFallbackSearchQueries } from "./fallback-search-queries.js";

describe("buildFallbackSearchQueries", () => {
  it("builds keyword and site-specific queries", () => {
    const queries = buildFallbackSearchQueries(
      "B2B SaaS founders struggle with brand consistency.",
      "Ship credible brands faster than agencies.",
      ["devtools", "branding"],
      "Acme",
      ["CompetitorOne"]
    );
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.length).toBeLessThanOrEqual(10);
    expect(queries.some((q) => q.includes("site:reddit.com"))).toBe(true);
    expect(queries.some((q) => q.includes("vs"))).toBe(true);
    expect(queries.every((q) => !q.toLowerCase().includes("acme"))).toBe(true);
  });

  it("falls back to market-only queries", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "",
      [],
      undefined,
      []
    );
    expect(queries.length).toBeGreaterThan(0);
    expect(queries[0]).toContain("Enterprise security teams");
  });

  it("skips competitor queries when market and positioning are empty", () => {
    const queries = buildFallbackSearchQueries("", "", ["keyword"], undefined, [
      "Competitor",
    ]);
    expect(queries.some((q) => q.includes("vs"))).toBe(false);
    expect(queries.some((q) => q.includes("keyword"))).toBe(true);
  });

  it("adds market and positioning competitor comparison queries", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "Ship credible brands faster than agencies.",
      [],
      undefined,
      ["CompetitorOne"]
    );
    expect(queries.some((q) => q.includes("vs"))).toBe(true);
    expect(queries.some((q) => q.includes("compared to"))).toBe(true);
  });

  it("adds positioning-only competitor comparison queries", () => {
    const queries = buildFallbackSearchQueries(
      "",
      "Ship credible brands faster than agencies.",
      [],
      undefined,
      ["CompetitorOne"]
    );
    expect(queries.some((q) => q.includes("compared to"))).toBe(true);
  });

  it("ignores competitors stripped to empty names", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "",
      [],
      "linkedin",
      ["linkedin"]
    );
    expect(queries.some((q) => q.includes("vs"))).toBe(false);
  });

  it("uses market-only fallback when all keyword queries are stripped", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "",
      ["linkedin"],
      undefined,
      undefined
    );
    expect(queries.length).toBeGreaterThan(0);
    expect(queries[0]).toContain("Enterprise security teams");
    expect(queries.every((q) => !/\blinkedin\b/i.test(q))).toBe(true);
  });

  it("adds positioning-only query when keywords and market are empty", () => {
    const queries = buildFallbackSearchQueries(
      "",
      "Ship credible brands faster than agencies.",
      [],
      undefined,
      []
    );
    expect(queries.some((q) => q.includes("Ship credible brands"))).toBe(true);
  });

  it("ignores non-array competitor input", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "Positioning line",
      ["keyword"],
      undefined,
      "not-an-array" as never
    );
    expect(queries.some((q) => q.includes("vs"))).toBe(false);
  });

  it("adds market-only competitor comparison without positioning text", () => {
    const queries = buildFallbackSearchQueries(
      "Enterprise security teams",
      "",
      [],
      undefined,
      ["CompetitorOne"]
    );
    expect(queries.some((q) => q.includes(" vs "))).toBe(true);
    expect(queries.some((q) => q.includes("compared to"))).toBe(false);
  });

  it("adds positioning competitor comparison without market text", () => {
    const queries = buildFallbackSearchQueries(
      "",
      "Ship credible brands faster than agencies.",
      [],
      undefined,
      ["CompetitorOne"]
    );
    expect(queries.some((q) => q.includes("compared to"))).toBe(true);
    expect(queries.some((q) => q.includes(" vs "))).toBe(false);
  });
});
