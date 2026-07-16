import { describe, expect, it, vi, beforeEach } from "vitest";
import type OpenAI from "openai";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentBucket } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import { runCopyPhase } from "./copy-phase.js";
import type { SkeletonPost } from "./types.js";

const mockRunPostAngleResearch = vi.fn();
const mockRunLoggedChatCompletion = vi.fn();
const mockRecordUsage = vi.fn();
const mockLogOpenAIError = vi.fn();

vi.mock("../topic-research", () => ({
  runPostAngleResearch: (...args: unknown[]) =>
    mockRunPostAngleResearch(...args),
}));
vi.mock("@/lib/llm/chat-completion", () => ({
  runLoggedChatCompletion: async (args: {
    execute?: () => Promise<unknown>;
    request?: { messages?: Array<{ content?: string }> };
  }) => {
    if (args.execute) {
      await args.execute();
    }
    return mockRunLoggedChatCompletion(args);
  },
}));
vi.mock("@/lib/llm/rate-limit", () => ({
  withAiRateLimit: <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("@/lib/llm/usage", () => ({
  recordUsage: (...args: unknown[]) => mockRecordUsage(...args),
  logOpenAIError: (...args: unknown[]) => mockLogOpenAIError(...args),
}));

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

const buckets: ContentBucket[] = [
  {
    mixCategory: "social_tactics",
    name: "Founder Tips",
    pillar: "Education",
    funnelStage: "TOFU",
    description: "Short actionable posts",
    primaryChannels: ["LinkedIn"],
    exampleAngles: ["Mistake Monday"],
  },
];

const gtm: GtmBlueprint = {
  targetMarket: "Teams",
  positioning: "Simple tools for fast shipping",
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

const skeleton: SkeletonPost = {
  id: "p1",
  platform: "LinkedIn",
  contentType: "short_post",
  templateIndex: 0,
  bucketName: "Founder Tips",
  angle: "Why teams need simple tools",
  _topic: "Async workflows",
  schedule: { week: 1, orderInWeek: 0 },
};

describe("runCopyPhase", () => {
  const create = vi.fn().mockResolvedValue({
    choices: [{ message: { content: "{}" } }],
  });
  const client = { chat: { completions: { create } } } as unknown as OpenAI;

  beforeEach(() => {
    mockRunPostAngleResearch.mockReset();
    mockRunLoggedChatCompletion.mockReset();
    mockRecordUsage.mockReset();
    mockLogOpenAIError.mockReset();
    create.mockClear();
    mockRunPostAngleResearch.mockResolvedValue("Angle research snippet");
  });

  it("returns null for invalid templateIndex", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const results = await runCopyPhase([{ ...skeleton, templateIndex: 99 }], {
      client,
      copyPrompt:
        "{{brandProfile}}{{bucketDescription}}{{angle}}{{assignedTopic}}{{topicResearch}}{{platform}}{{contentType}}{{toneNotes}}",
      brandProfile: "Brand",
      toneNotes: "Direct",
      topicResearch: "Global research",
      buckets,
      templates,
      gtm,
      productName: "Acme",
    });
    expect(results).toEqual([null]);
    warnSpy.mockRestore();
  });

  it("returns null for negative templateIndex", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const results = await runCopyPhase([{ ...skeleton, templateIndex: -1 }], {
      client,
      copyPrompt: "{{angle}}",
      brandProfile: "Brand",
      toneNotes: "Direct",
      topicResearch: "",
      buckets,
      templates,
      gtm,
    });
    expect(results).toEqual([null]);
    warnSpy.mockRestore();
  });

  it("generates copy when LLM returns valid JSON", async () => {
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({
        headline: "Headline",
        body: "Body copy here.",
        cta: "CTA",
        caption: "Caption",
      }),
      usage: { prompt_tokens: 1, completion_tokens: 2 },
    });

    const results = await runCopyPhase([skeleton], {
      client,
      copyPrompt:
        "{{brandProfile}}{{bucketDescription}}{{angle}}{{assignedTopic}}{{topicResearch}}{{platform}}{{contentType}}{{toneNotes}}",
      brandProfile: "Brand",
      toneNotes: "Direct",
      topicResearch: "Global research",
      buckets,
      templates,
      gtm,
      productName: "Acme",
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.copy.headline).toBe("Headline");
    expect(mockRunPostAngleResearch).toHaveBeenCalledWith(
      "Async workflows",
      "Simple tools for fast shipping",
      "Acme"
    );
    expect(create).toHaveBeenCalled();
    expect(mockRecordUsage).toHaveBeenCalled();
  });

  it("uses bucket description when bucket is found", async () => {
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "Body text." }),
      usage: {},
    });

    await runCopyPhase(
      [{ ...skeleton, bucketName: "Founder Tips", angle: "Angle" }],
      {
        client,
        copyPrompt: "{{bucketDescription}}{{angle}}",
        brandProfile: "",
        toneNotes: "",
        topicResearch: "",
        buckets,
        templates,
        gtm,
      }
    );

    const prompt = String(
      mockRunLoggedChatCompletion.mock.calls[0]?.[0]?.request?.messages?.[0]
        ?.content ?? ""
    );
    expect(prompt).toContain("[social_tactics]");
    expect(prompt).toContain("Founder Tips");
  });

  it("uses bucket name for research when topic and angle are absent", async () => {
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "Body text." }),
      usage: {},
    });

    await runCopyPhase(
      [
        {
          ...skeleton,
          _topic: undefined,
          angle: undefined,
          bucketName: "Founder Tips",
        },
      ],
      {
        client,
        copyPrompt: "{{angle}}",
        brandProfile: "",
        toneNotes: "",
        topicResearch: "",
        buckets,
        templates,
        gtm,
      }
    );

    expect(mockRunPostAngleResearch).toHaveBeenCalledWith(
      "Founder Tips",
      expect.any(String),
      undefined
    );
  });

  it("returns null when completion content is empty", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: undefined,
      usage: {},
    });
    const results = await runCopyPhase([skeleton], {
      client,
      copyPrompt: "{{angle}}",
      brandProfile: "",
      toneNotes: "",
      topicResearch: "",
      buckets,
      templates,
      gtm,
    });
    expect(results[0]).toBeNull();
    warnSpy.mockRestore();
  });

  it("uses topic research only when post research is empty", async () => {
    mockRunPostAngleResearch.mockResolvedValue("");
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "B" }),
      usage: {},
    });

    await runCopyPhase([{ ...skeleton, _topic: undefined }], {
      client,
      copyPrompt: "{{topicResearch}}",
      brandProfile: "Brand",
      toneNotes: "",
      topicResearch: "x".repeat(2500),
      buckets: [],
      templates,
      gtm,
    });

    const prompt =
      mockRunLoggedChatCompletion.mock.calls[0]?.[0]?.request?.messages?.[0]
        ?.content ?? "";
    expect(String(prompt).length).toBeLessThanOrEqual(2000);
  });

  it("uses bucket name fallback and omits assigned topic block without _topic", async () => {
    mockRunPostAngleResearch.mockResolvedValue("");
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "Body text." }),
      usage: {},
    });

    await runCopyPhase(
      [{ ...skeleton, _topic: undefined, bucketName: "Unknown bucket" }],
      {
        client,
        copyPrompt:
          "{{bucketDescription}}{{angle}}{{assignedTopic}}{{topicResearch}}",
        brandProfile: "",
        toneNotes: "",
        topicResearch: "Global",
        buckets: [],
        templates,
        gtm,
      }
    );

    const prompt = String(
      mockRunLoggedChatCompletion.mock.calls[0]?.[0]?.request?.messages?.[0]
        ?.content ?? ""
    );
    expect(prompt).toContain("Unknown bucket");
    expect(prompt).not.toContain("Assigned topic");
  });

  it("returns null on parse failure or LLM error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockRunLoggedChatCompletion.mockResolvedValueOnce({
      content: "not-json",
      usage: {},
    });
    const parseFail = await runCopyPhase([skeleton], {
      client,
      copyPrompt: "{{angle}}",
      brandProfile: "",
      toneNotes: "",
      topicResearch: "",
      buckets,
      templates,
      gtm,
    });
    expect(parseFail[0]).toBeNull();

    mockRunLoggedChatCompletion.mockRejectedValueOnce(new Error("boom"));
    const llmFail = await runCopyPhase([skeleton], {
      client,
      copyPrompt: "{{angle}}",
      brandProfile: "",
      toneNotes: "",
      topicResearch: "",
      buckets,
      templates,
      gtm,
    });
    expect(llmFail[0]).toBeNull();
    expect(mockLogOpenAIError).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("uses skeleton schedule date when assembling copy", async () => {
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "Body text." }),
      usage: {},
    });

    const results = await runCopyPhase(
      [
        {
          ...skeleton,
          _topic: undefined,
          angle: "Angle only",
          schedule: { week: 1, orderInWeek: 0, date: "2026-06-01" },
        },
      ],
      {
        client,
        copyPrompt: "{{angle}}",
        brandProfile: "",
        toneNotes: "",
        topicResearch: "",
        buckets: [],
        templates,
        gtm,
      }
    );

    expect(results[0]?.skeleton.schedule?.date).toBe("2026-06-01");
    expect(mockRunPostAngleResearch).toHaveBeenCalledWith(
      "Angle only",
      expect.any(String),
      undefined
    );
  });

  it("uses general bucket description and empty angle when bucket metadata is missing", async () => {
    mockRunLoggedChatCompletion.mockResolvedValue({
      content: JSON.stringify({ headline: "H", body: "Body text." }),
      usage: {},
    });

    await runCopyPhase(
      [
        {
          ...skeleton,
          bucketName: undefined,
          angle: undefined,
          _topic: undefined,
        },
      ],
      {
        client,
        copyPrompt: "{{bucketDescription}}{{angle}}",
        brandProfile: "",
        toneNotes: "",
        topicResearch: "Global",
        buckets: [],
        templates,
        gtm,
      }
    );

    const prompt = String(
      mockRunLoggedChatCompletion.mock.calls[0]?.[0]?.request?.messages?.[0]
        ?.content ?? ""
    );
    expect(prompt).toContain("General content");
    expect(mockRunPostAngleResearch).toHaveBeenCalledWith(
      "",
      expect.any(String),
      undefined
    );
  });
});
