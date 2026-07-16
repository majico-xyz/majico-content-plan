import { describe, expect, it } from "vitest";
import {
  SNIPPET_SUMMARY_MAX_CHARS,
  summariseSnippets,
} from "./snippet-summary.js";

describe("summariseSnippets", () => {
  it("returns empty string for no snippets", () => {
    expect(summariseSnippets([{ query: "q", snippets: [] }])).toBe("");
  });

  it("formats query groups and truncates long snippets", () => {
    const long = "x".repeat(400);
    const summary = summariseSnippets([
      { query: "brand trends", snippets: [long, "short"] },
    ]);
    expect(summary).toContain("[brand trends]");
    expect(summary).toContain("- " + "x".repeat(250));
    expect(summary).toContain("- short");
  });

  it("caps output length", () => {
    const groups = Array.from({ length: 50 }, (_, i) => ({
      query: `query-${i}`,
      snippets: ["snippet ".repeat(100)],
    }));
    expect(summariseSnippets(groups).length).toBeLessThanOrEqual(
      SNIPPET_SUMMARY_MAX_CHARS
    );
  });
});
