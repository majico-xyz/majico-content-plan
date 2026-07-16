import type OpenAI from "openai";
import type { ContentBucket } from "@majico-xyz/content-strategy";
import type { CarouselPlan, CopyPhaseResult, SlideCopyResult } from "./types.js";
export interface CarouselPhaseContext {
    client: OpenAI;
    brandProfile: string;
    toneNotes: string;
    buckets: ContentBucket[];
}
/** Phase 3: carousel slide planning + per-slide copy. */
export declare function runCarouselPhase(copyResults: (CopyPhaseResult | null)[], ctx: CarouselPhaseContext): Promise<Map<number, {
    plan: CarouselPlan;
    slides: SlideCopyResult[];
}>>;
