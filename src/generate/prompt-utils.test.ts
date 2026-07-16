import { describe, expect, it } from "vitest";
import type {
  ContentBucket,
  ContentStrategy,
} from "@majico-xyz/content-strategy";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  buildBrandProfile,
  buildBucketsSummary,
  findBucket,
  loadPrompt,
  safeJsonParse,
  toInt,
} from "./prompt-utils.js";

const gtm: GtmBlueprint = {
  targetMarket: "B2B SaaS founders",
  positioning: "Ship credible brands fast",
  primaryChannel: "LinkedIn",
  supportingChannels: ["Blog"],
  contentEngineFocus: ["LinkedIn posts"],
  jtbd: {
    jobPerformer: "founder",
    focusJob: "ship faster",
    jobStories: [
      { when: "launching", wantTo: "look credible", soICan: "win trust" },
    ],
    successCriteria: ["consistent brand"],
  },
};

const strategy: ContentStrategy = {
  contentPillars: ["Education", "Proof"],
  postIdeas: [],
  cadence: { linkedin: "3x/week", x: "5x/week" },
  toneNotes: "Direct",
  contentBuckets: [],
};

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

describe("content-plan prompt-utils", () => {
  it("safeJsonParse strips fences and parses JSON", () => {
    expect(safeJsonParse<{ ok: boolean }>('```json\n{"ok":true}\n```')).toEqual(
      { ok: true }
    );
    expect(safeJsonParse("not json")).toBeNull();
    expect(safeJsonParse("```json\n{broken\n```")).toBeNull();
    expect(safeJsonParse('```json\n{"ok":}\n```')).toBeNull();
  });

  it("buildBrandProfile includes optional product and channels", () => {
    const withProduct = buildBrandProfile(gtm, strategy, "Acme");
    expect(withProduct).toContain("Product: Acme");
    expect(withProduct).toContain("Supporting channels: Blog");

    const withBrand = buildBrandProfile(gtm, strategy, "Acme", {
      brandStory: "Builder-first brand OS.",
      brandMdExcerpt: "## Positioning\nRepo-ready artifacts.",
      oneLiner: "Ship credible brands fast.",
      researchSynthesis: "Founders want exports, not decks.",
    });
    expect(withBrand).toContain("Brand story:");
    expect(withBrand).toContain("Brand guidelines excerpt:");
    expect(withBrand).toContain("Market research:");

    const withoutProduct = buildBrandProfile(
      { ...gtm, supportingChannels: [] },
      strategy
    );
    expect(withoutProduct).not.toContain("Supporting channels");
  });

  it("buildBrandProfile omits content pillars when missing or empty", () => {
    const withoutPillars = buildBrandProfile(gtm, {
      ...strategy,
      contentPillars: undefined as unknown as string[],
    });
    expect(withoutPillars).not.toContain("Content pillars:");
    expect(withoutPillars).toContain("Target market:");

    const emptyPillars = buildBrandProfile(gtm, {
      ...strategy,
      contentPillars: [],
    });
    expect(emptyPillars).not.toContain("Content pillars:");
  });

  it("buildBucketsSummary formats angles when present", () => {
    expect(buildBucketsSummary(buckets)).toContain("Angles: Mistake Monday");
    expect(
      buildBucketsSummary([{ ...buckets[0]!, exampleAngles: [] }])
    ).not.toContain("Angles:");
  });

  it("findBucket matches case-insensitively", () => {
    expect(findBucket("founder tips", buckets)?.name).toBe("Founder Tips");
    expect(findBucket(undefined, buckets)).toBeUndefined();
  });

  it("toInt coerces numbers and numeric strings", () => {
    expect(toInt(3.7)).toBe(4);
    expect(toInt("12")).toBe(12);
    expect(toInt("nope")).toBeUndefined();
    expect(toInt({})).toBeUndefined();
  });

  it("loadPrompt returns empty string for missing files", () => {
    expect(loadPrompt("definitely-missing-prompt-file")).toBe("");
  });

  it("loadPrompt strips comment lines from prompt files", () => {
    const promptsDir = join(process.cwd(), "lib", "llm", "prompts");
    mkdirSync(promptsDir, { recursive: true });
    const filePath = join(promptsDir, "unit-test-prompt-utils.txt");
    writeFileSync(
      filePath,
      "# comment line\n\nBody line\n# another comment\nTail",
      "utf-8"
    );
    try {
      expect(loadPrompt("unit-test-prompt-utils")).toBe("Body line\nTail");
    } finally {
      if (existsSync(filePath)) rmSync(filePath);
    }
  });
});
