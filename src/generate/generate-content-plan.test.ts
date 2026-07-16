import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";

const mockRunSkeletonPhase = vi.fn();
const mockRunCopyPhase = vi.fn();
const mockRunCarouselPhase = vi.fn();
const mockAssemblePosts = vi.fn();
const mockLoadPrompt = vi.fn();

vi.mock("./skeleton-phase", () => ({
  runSkeletonPhase: (...args: unknown[]) => mockRunSkeletonPhase(...args),
}));
vi.mock("./copy-phase", () => ({
  runCopyPhase: (...args: unknown[]) => mockRunCopyPhase(...args),
}));
vi.mock("./carousel-phase", () => ({
  runCarouselPhase: (...args: unknown[]) => mockRunCarouselPhase(...args),
}));
vi.mock("./assemble-posts", () => ({
  assemblePosts: (...args: unknown[]) => mockAssemblePosts(...args),
}));
vi.mock("./prompt-utils", async (importOriginal) => {
  const orig = await importOriginal<typeof import("./prompt-utils")>();
  return {
    ...orig,
    loadPrompt: (...args: unknown[]) => mockLoadPrompt(...args),
  };
});
vi.mock("openai", () => ({
  default: class MockOpenAI {},
}));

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
  contentPillars: ["P1"],
  cadence: { linkedin: "2/week", x: "1/week" },
  toneNotes: "Professional",
  postIdeas: [],
  contentBuckets: [],
};
const templates: PlatformTemplate[] = [
  {
    platform: "LinkedIn",
    type: "short_post",
    name: "Template A",
    description: "Desc",
    useCase: "Use",
    blocks: [],
  },
];

describe("generateContentPlanSnapshot", () => {
  beforeEach(() => {
    mockRunSkeletonPhase.mockReset();
    mockRunCopyPhase.mockReset();
    mockRunCarouselPhase.mockReset();
    mockAssemblePosts.mockReset();
    mockLoadPrompt.mockReset();
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    mockLoadPrompt.mockImplementation((name: string) =>
      name === "content-plan-skeleton" || name === "content-plan-post-copy"
        ? "prompt body"
        : ""
    );
    mockRunSkeletonPhase.mockResolvedValue([
      {
        id: "p1",
        platform: "LinkedIn",
        contentType: "short_post",
        templateIndex: 0,
        schedule: { week: 1, orderInWeek: 0 },
      },
    ]);
    mockRunCopyPhase.mockResolvedValue([]);
    mockRunCarouselPhase.mockResolvedValue(new Map());
    mockAssemblePosts.mockReturnValue({ posts: [], generatedAt: "now" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when API key or prompts are missing", async () => {
    vi.unstubAllEnvs();
    delete process.env.OPENAI_API_KEY;
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    expect(
      await generateContentPlanSnapshot(gtm, strategy, templates)
    ).toBeNull();

    vi.stubEnv("OPENAI_API_KEY", "test-key");
    mockLoadPrompt.mockReturnValueOnce("").mockReturnValueOnce("copy");
    expect(
      await generateContentPlanSnapshot(gtm, strategy, templates)
    ).toBeNull();

    mockLoadPrompt.mockReturnValueOnce("skel").mockReturnValueOnce("");
    expect(
      await generateContentPlanSnapshot(gtm, strategy, templates)
    ).toBeNull();
  });

  it("orchestrates phases and passes slots path options", async () => {
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    const snapshot = await generateContentPlanSnapshot(
      gtm,
      strategy,
      templates,
      {
        startDate: "2026-06-02",
        topicResearchTopics: ["Topic A"],
        topicResearch: "Research",
        jtbdSummary: "JTBD",
        productName: "Acme",
      }
    );

    expect(snapshot).toEqual({ posts: [], generatedAt: "now" });
    expect(mockRunSkeletonPhase).toHaveBeenCalledWith(
      expect.objectContaining({
        useSlotsPath: true,
        startDate: "2026-06-02",
        periodStart: "2026-06",
      })
    );
    expect(mockAssemblePosts).toHaveBeenCalledWith(
      [],
      expect.any(Map),
      expect.objectContaining({
        useSlotsPath: true,
        startDate: "2026-06-02",
        periodStart: "2026-06",
      })
    );
  });

  it("returns null when skeleton phase fails", async () => {
    mockRunSkeletonPhase.mockResolvedValueOnce(null);
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    expect(
      await generateContentPlanSnapshot(gtm, strategy, templates)
    ).toBeNull();
  });

  it("uses empty-buckets summary when strategy has no buckets", async () => {
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    await generateContentPlanSnapshot(gtm, strategy, templates);
    expect(mockRunSkeletonPhase).toHaveBeenCalledWith(
      expect.objectContaining({
        bucketsSummary: expect.stringContaining("No content buckets defined"),
      })
    );
  });

  it("disables slots path when topic research topics are absent", async () => {
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    await generateContentPlanSnapshot(gtm, strategy, templates, {
      startDate: "2026-06-02",
    });
    expect(mockRunSkeletonPhase).toHaveBeenCalledWith(
      expect.objectContaining({ useSlotsPath: false })
    );
  });

  it("builds buckets summary when strategy includes buckets", async () => {
    const { generateContentPlanSnapshot } =
      await import("./generate-content-plan");
    await generateContentPlanSnapshot(
      gtm,
      {
        ...strategy,
        toneNotes: undefined as unknown as string,
        contentBuckets: [
          {
            mixCategory: "social_tactics",
            name: "Tips",
            pillar: "Education",
            funnelStage: "TOFU",
            description: "Short posts",
            primaryChannels: ["LinkedIn"],
            exampleAngles: [],
          },
        ],
      },
      templates
    );
    expect(mockRunSkeletonPhase).toHaveBeenCalledWith(
      expect.objectContaining({
        bucketsSummary: expect.stringContaining("Tips"),
      })
    );
  });
});
