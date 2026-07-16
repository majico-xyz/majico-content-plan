import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";

const mockCreate = vi.fn();
vi.mock("openai", () => ({
  default: class MockOpenAI {
    chat = {
      completions: {
        create: mockCreate,
      },
    };
  },
}));
vi.mock("@/lib/llm/usage", () => ({
  recordUsage: vi.fn(),
  logOpenAIError: vi.fn(),
  getUsageContext: vi.fn(() => undefined),
}));
vi.mock("@/lib/llm/rate-limit", () => ({
  withAiRateLimit: <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("./topic-research", () => ({
  runPostAngleResearch: vi.fn().mockResolvedValue(""),
  runTopicResearch: vi.fn().mockResolvedValue({
    snippets: [],
    summary: "",
    topics: [],
  }),
}));
vi.mock("node:fs", async (importOriginal) => {
  const orig = (await importOriginal()) as typeof import("node:fs");
  return {
    ...orig,
    existsSync: (p: string) =>
      String(p).includes("content-plan-skeleton") ||
      String(p).includes("content-plan-post-copy") ||
      (orig.existsSync as (p: string) => boolean)(p),
    readFileSync: (p: string, ...args: unknown[]) => {
      if (String(p).includes("content-plan-skeleton"))
        return "Skeleton prompt {{brandProfile}} {{contentBuckets}} {{toneNotes}} {{templates}}";
      if (String(p).includes("content-plan-post-copy"))
        return "Copy prompt {{brandProfile}} {{bucketDescription}} {{angle}} {{topicResearch}} {{platform}} {{contentType}} {{toneNotes}}";
      return (orig.readFileSync as (p: string, ...a: unknown[]) => string)(
        p,
        ...args
      );
    },
  };
});

describe("generateContentPlanSnapshot", () => {
  const gtm: GtmBlueprint = {
    targetMarket: "Teams",
    positioning: "Simple tools",
    primaryChannel: "LinkedIn",
    supportingChannels: [],
    contentEngineFocus: [],
    jtbd: {
      jobPerformer: "",
      focusJob: "",
      jobStories: [],
      successCriteria: [],
    },
  };
  const strategy: ContentStrategy = {
    contentPillars: ["P1", "P2"],
    cadence: { linkedin: "2/week", x: "1/week" },
    toneNotes: "Professional",
    postIdeas: [],
  };
  const templates: PlatformTemplate[] = [
    {
      platform: "LinkedIn",
      type: "short_post",
      name: "Template A",
      description: "Desc A",
      useCase: "Use case A",
      blocks: [],
    },
  ];

  beforeEach(() => {
    mockCreate.mockReset();
    vi.stubEnv("OPENAI_API_KEY", "test-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when OPENAI_API_KEY is missing", async () => {
    vi.unstubAllEnvs();
    delete process.env.OPENAI_API_KEY;
    const { generateContentPlanSnapshot } = await import("./generate");
    const result = await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(result).toBeNull();
  });

  it("returns snapshot when skeleton + copy calls succeed", async () => {
    const skeletonJson = JSON.stringify({
      posts: [
        {
          id: "post-1",
          platform: "LinkedIn",
          contentType: "short_post",
          templateIndex: 0,
          bucketName: "P1",
          angle: "Why teams need simple tools",
          schedule: { week: 1, orderInWeek: 0 },
        },
      ],
    });
    const copyJson = JSON.stringify({
      headline: "Simple Tools Win",
      body: "Teams that use simple tools ship faster. Here is why.",
      cta: "Save this for later",
      caption: "What tools does your team rely on? #productivity",
      title: "First Post",
    });

    mockCreate
      .mockResolvedValueOnce({
        choices: [{ message: { content: skeletonJson } }],
        usage: { prompt_tokens: 10, completion_tokens: 20 },
      })
      .mockResolvedValueOnce({
        choices: [{ message: { content: copyJson } }],
        usage: { prompt_tokens: 10, completion_tokens: 30 },
      });

    const { generateContentPlanSnapshot } = await import("./generate");
    const result = await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(result).not.toBeNull();
    expect(result!.posts).toHaveLength(1);
    expect(result!.posts[0].title).toBe("First Post");
    expect(result!.posts[0].platform).toBe("LinkedIn");
    expect(result!.posts[0].copy.headline).toBe("Simple Tools Win");
    expect(result!.posts[0].copy.body).toContain("ship faster");
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it("returns null when skeleton returns empty content", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: "" } }],
      usage: { prompt_tokens: 10, completion_tokens: 0 },
    });
    const { generateContentPlanSnapshot } = await import("./generate");
    const result = await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(result).toBeNull();
  });

  it("returns null when skeleton returns invalid JSON", async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: '{"posts": "not-an-array"}' } }],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    });
    const { generateContentPlanSnapshot } = await import("./generate");
    const result = await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(result).toBeNull();
  });

  it("filters out posts with invalid templateIndex in skeleton", async () => {
    const skeletonJson = JSON.stringify({
      posts: [
        {
          id: "post-1",
          templateIndex: 99,
          bucketName: "P1",
          angle: "Bad",
          schedule: { week: 1, orderInWeek: 0 },
        },
      ],
    });
    mockCreate.mockResolvedValueOnce({
      choices: [{ message: { content: skeletonJson } }],
      usage: { prompt_tokens: 10, completion_tokens: 20 },
    });
    const { generateContentPlanSnapshot } = await import("./generate");
    const result = await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(result).not.toBeNull();
    expect(result!.posts).toHaveLength(0);
  });
});
