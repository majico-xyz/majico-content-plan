import { describe, expect, it, vi, beforeEach } from "vitest";

const mockWebSearchWithCache = vi.fn();

vi.mock("@/lib/search/client", () => ({
  webSearchWithCache: (...args: unknown[]) => mockWebSearchWithCache(...args),
}));

describe("runPostAngleResearch", () => {
  beforeEach(() => {
    mockWebSearchWithCache.mockReset();
  });

  it("returns empty string for short angles", async () => {
    const { runPostAngleResearch } = await import("./post-angle-research");
    expect(await runPostAngleResearch("abc")).toBe("");
  });

  it("returns empty string when no searchable base remains", async () => {
    const { runPostAngleResearch } = await import("./post-angle-research");
    expect(
      await runPostAngleResearch("TOFU tweet thread", "Acme", "Acme")
    ).toBe("");
    expect(await runPostAngleResearch("thread")).toBe("");
  });

  it("summarizes web search results for a topic angle", async () => {
    mockWebSearchWithCache.mockResolvedValue([
      {
        title: "Result title",
        snippet: "Useful snippet about onboarding workflows for teams.",
        url: "https://example.com",
      },
    ]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    const summary = await runPostAngleResearch(
      "How async onboarding workflows reduce churn for remote teams",
      "B2B SaaS onboarding",
      "Majico"
    );
    expect(summary.length).toBeGreaterThan(0);
    expect(summary).toContain("Result title");
    expect(mockWebSearchWithCache).toHaveBeenCalled();
  });

  it("returns empty string when search throws", async () => {
    mockWebSearchWithCache.mockRejectedValue(new Error("network"));
    const { runPostAngleResearch } = await import("./post-angle-research");
    const summary = await runPostAngleResearch(
      "Reliable deployment pipelines for startup teams",
      "DevOps founders"
    );
    expect(summary).toBe("");
  });

  it("includes niche context in queries when provided", async () => {
    mockWebSearchWithCache.mockResolvedValue([]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    await runPostAngleResearch(
      "Practical brand consistency workflows for solo founders",
      "solo SaaS founders"
    );
    const queries = mockWebSearchWithCache.mock.calls.map((c) => c[0]);
    expect(queries.some((q) => String(q).includes("solo SaaS"))).toBe(true);
  });

  it("uses niche context when angle keywords are stripped away", async () => {
    mockWebSearchWithCache.mockResolvedValue([]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    await runPostAngleResearch("tweet thread", "DevOps founders");
    expect(mockWebSearchWithCache).toHaveBeenCalled();
    expect(
      mockWebSearchWithCache.mock.calls.some((c) =>
        String(c[0]).includes("DevOps founders")
      )
    ).toBe(true);
  });

  it("ignores rejected search promises in settled results", async () => {
    mockWebSearchWithCache
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("fail"));
    const { runPostAngleResearch } = await import("./post-angle-research");
    const summary = await runPostAngleResearch(
      "Practical onboarding workflows for remote teams",
      "B2B SaaS"
    );
    expect(summary).toBe("");
  });

  it("returns snippet lines when search succeeds", async () => {
    mockWebSearchWithCache.mockResolvedValue([
      {
        title: "Guide",
        snippet: "Onboarding tips for distributed teams.",
        url: "https://example.com",
      },
    ]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    const summary = await runPostAngleResearch(
      "Distributed onboarding workflows for engineering teams",
      "B2B SaaS"
    );
    expect(summary).toContain("Guide");
  });

  it("falls back to stripped angle text when keyword tokens are removed", async () => {
    mockWebSearchWithCache.mockResolvedValue([]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    await runPostAngleResearch("showing quick playbook examples", "");
    expect(mockWebSearchWithCache).toHaveBeenCalled();
  });

  it("includes niche context fragment in search queries", async () => {
    mockWebSearchWithCache.mockResolvedValue([]);
    const { runPostAngleResearch } = await import("./post-angle-research");
    await runPostAngleResearch("thread", "founders building devtools");
    const queries = mockWebSearchWithCache.mock.calls.map((c) => String(c[0]));
    expect(queries.some((q) => q.includes("founders building devtools"))).toBe(
      true
    );
  });
});
