import type OpenAI from "openai";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import type { SkeletonPost } from "./types.js";
export interface SkeletonPhaseContext {
    client: OpenAI;
    strategy: ContentStrategy;
    templates: PlatformTemplate[];
    skeletonPrompt: string;
    brandProfile: string;
    bucketsSummary: string;
    toneNotes: string;
    topicResearch: string;
    jtbdSummary: string;
    templatesSummary: string;
    useSlotsPath: boolean;
    startDate?: string;
    topicResearchTopics?: string[];
    periodStart?: string;
}
/**
 * Phase 1: generate skeleton posts (slots-driven or free-form).
 * Returns null on hard failure; empty array triggers free-form fallback when slots path fails softly.
 */
export declare function runSkeletonPhase(ctx: SkeletonPhaseContext): Promise<SkeletonPost[] | null>;
