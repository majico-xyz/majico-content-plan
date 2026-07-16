/**
 * Generate a content plan (calendar) in two phases:
 * 1. Skeleton: one LLM call decides what to post and when (bucket, template, schedule, angle).
 * 2. Copy: one LLM call per post writes the actual headline, body, CTA, caption.
 * Dates are computed server-side from startDate + week + orderInWeek.
 */
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import type { ContentPlanSnapshot } from "../types.js";
import type { GeneratePlanOpts } from "./types.js";
export type { GeneratePlanOpts } from "./types.js";
/**
 * Generate a content plan snapshot (calendar) from GTM, strategy, templates, and research.
 * Phase 1: skeleton (all posts, no copy). Phase 2: one LLM call per post for copy.
 */
export declare function generateContentPlanSnapshot(gtm: GtmBlueprint, strategy: ContentStrategy, templates: PlatformTemplate[], opts?: GeneratePlanOpts): Promise<ContentPlanSnapshot | null>;
