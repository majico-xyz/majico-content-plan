/**
 * Generate a content plan (calendar) in two phases:
 * 1. Skeleton: one LLM call decides what to post and when (bucket, template, schedule, angle).
 * 2. Copy: one LLM call per post writes the actual headline, body, CTA, caption.
 * Dates are computed server-side from startDate + week + orderInWeek.
 */

import OpenAI from "openai";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import type { ContentPlanSnapshot } from "../types.js";
import {
  loadPrompt,
  buildBrandProfile,
  buildBucketsSummary,
} from "./prompt-utils.js";
import { runSkeletonPhase } from "./skeleton-phase.js";
import { runCopyPhase } from "./copy-phase.js";
import { runCarouselPhase } from "./carousel-phase.js";
import { assemblePosts } from "./assemble-posts.js";
import type { GeneratePlanOpts } from "./types.js";

const LOG_PREFIX = "[ContentPlan]";

export type { GeneratePlanOpts } from "./types.js";

/**
 * Generate a content plan snapshot (calendar) from GTM, strategy, templates, and research.
 * Phase 1: skeleton (all posts, no copy). Phase 2: one LLM call per post for copy.
 */
export async function generateContentPlanSnapshot(
  gtm: GtmBlueprint,
  strategy: ContentStrategy,
  templates: PlatformTemplate[],
  opts?: GeneratePlanOpts
): Promise<ContentPlanSnapshot | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    console.warn(`${LOG_PREFIX} OPENAI_API_KEY not set`);
    return null;
  }

  const client = new OpenAI({ apiKey: key });
  const skeletonPrompt = loadPrompt("content-plan-skeleton");
  const copyPrompt = loadPrompt("content-plan-post-copy");
  if (!skeletonPrompt) {
    console.warn(`${LOG_PREFIX} content-plan-skeleton prompt missing`);
    return null;
  }
  if (!copyPrompt) {
    console.warn(`${LOG_PREFIX} content-plan-post-copy prompt missing`);
    return null;
  }

  const buckets = strategy.contentBuckets ?? [];
  const brandProfile = buildBrandProfile(gtm, strategy, opts?.productName, {
    brandStory: opts?.brandStory,
    brandMdExcerpt: opts?.brandMdExcerpt,
    oneLiner: opts?.oneLiner,
    researchSynthesis: opts?.researchSynthesis,
  });
  const bucketsSummary =
    buckets.length > 0
      ? buildBucketsSummary(buckets)
      : "No content buckets defined. Use the content pillars to decide post topics.";
  const toneNotes = (strategy.toneNotes ?? "").slice(0, 600);
  const topicResearch =
    opts?.topicResearch?.slice(0, 3000) || "No topic research available.";
  const jtbdSummary =
    opts?.jtbdSummary?.slice(0, 1200) || "No JTBD summary available.";

  const templatesSummary = templates
    .slice(0, 40)
    .map((t, index) => `${index}: [${t.platform} – ${t.type}] ${t.name}`)
    .join("\n");

  const useSlotsPath =
    opts?.startDate &&
    strategy.cadence &&
    (opts?.topicResearchTopics?.length ?? 0) > 0;
  const periodStart = opts?.startDate?.slice(0, 7); // YYYY-MM

  const skeletonPosts = await runSkeletonPhase({
    client,
    strategy,
    templates,
    skeletonPrompt,
    brandProfile,
    bucketsSummary,
    toneNotes,
    topicResearch,
    jtbdSummary,
    templatesSummary,
    useSlotsPath: !!useSlotsPath,
    startDate: opts?.startDate,
    topicResearchTopics: opts?.topicResearchTopics,
    periodStart,
  });
  if (!skeletonPosts) return null;

  const copyResults = await runCopyPhase(skeletonPosts, {
    client,
    copyPrompt,
    brandProfile,
    toneNotes,
    topicResearch,
    buckets,
    templates,
    gtm,
    productName: opts?.productName,
  });

  const carouselResults = await runCarouselPhase(copyResults, {
    client,
    brandProfile,
    toneNotes,
    buckets,
  });

  return assemblePosts(copyResults, carouselResults, {
    strategy,
    skeletonPosts,
    useSlotsPath: !!useSlotsPath,
    startDate: opts?.startDate,
    periodStart,
  });
}
