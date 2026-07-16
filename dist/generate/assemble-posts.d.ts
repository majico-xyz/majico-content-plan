import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { ContentPlanSnapshot } from "../types.js";
import type { CopyPhaseResult, SkeletonPost, SlideCopyResult } from "./types.js";
export interface AssemblePostsContext {
    strategy: ContentStrategy;
    skeletonPosts: SkeletonPost[];
    useSlotsPath: boolean;
    startDate?: string;
    periodStart?: string;
}
/** Assemble PostSpec[] from copy and carousel results. */
export declare function assemblePosts(copyResults: (CopyPhaseResult | null)[], carouselResults: Map<number, {
    plan: {
        slideCount: number;
    };
    slides: SlideCopyResult[];
}>, ctx: AssemblePostsContext): ContentPlanSnapshot;
