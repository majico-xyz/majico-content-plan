import type OpenAI from "openai";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentBucket } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import type { CopyPhaseResult, SkeletonPost } from "./types.js";
export interface CopyPhaseContext {
    client: OpenAI;
    copyPrompt: string;
    brandProfile: string;
    toneNotes: string;
    topicResearch: string;
    buckets: ContentBucket[];
    templates: PlatformTemplate[];
    gtm: GtmBlueprint;
    productName?: string;
}
/** Phase 2: per-post research + copy generation. */
export declare function runCopyPhase(skeletonPosts: SkeletonPost[], ctx: CopyPhaseContext): Promise<(CopyPhaseResult | null)[]>;
