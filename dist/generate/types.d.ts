import type { PlatformTemplate } from "@majico-xyz/content-templates";
export interface SkeletonPost {
    id: string;
    platform: string;
    contentType: string;
    templateIndex: number | string;
    bucketName?: string;
    angle?: string;
    schedule: {
        week?: number | string;
        orderInWeek?: number | string;
        date?: string;
    };
    /** Set when generated from slots; used for final PostSpec.schedule.date and .topic */
    _slotDate?: string;
    _topic?: string;
}
export interface CopyResult {
    headline?: string;
    body?: string;
    cta?: string;
    caption?: string;
    title?: string;
}
export interface CarouselPlan {
    slideCount: number;
    slides: {
        slideNumber: number;
        role: string;
        topic: string;
    }[];
}
export interface SlideCopyResult {
    headline?: string;
    body?: string;
    cta?: string;
}
export interface CarouselCopyResponse {
    slides?: SlideCopyResult[];
}
export interface CopyPhaseResult {
    skeleton: SkeletonPost;
    tpl: PlatformTemplate;
    idx: number;
    copy: CopyResult;
}
export interface GeneratePlanOpts {
    /** Topic research from strategy (internet research). Plan is built on this; do not re-run. */
    topicResearch?: string;
    /** Extracted topic list from strategy; used to assign topics to slots (one per slot, spread by week). */
    topicResearchTopics?: string[];
    /** Short JTBD summary so skeleton aligns with the job. */
    jtbdSummary?: string;
    productName?: string;
    startDate?: string;
    brandStory?: string;
    brandMdExcerpt?: string;
    oneLiner?: string;
    researchSynthesis?: string;
}
