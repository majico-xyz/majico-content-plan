import type { ContentPlatform, ContentTemplateType } from "@majico-xyz/content-templates";
export interface PostSpecCopyFields {
    headline?: string;
    body?: string;
    cta?: string;
    caption?: string;
}
export interface PostSpecSchedule {
    /** ISO date string (YYYY-MM-DD) or null when unscheduled. */
    date?: string | null;
    /** Week index (1-based). */
    week?: number;
    /** Order of the post within its week (0-based). Used for date computation. */
    orderInWeek?: number;
}
export type PostStatus = "planned" | "draft" | "published";
export interface PostSpec {
    id: string;
    platform: ContentPlatform;
    contentType: ContentTemplateType;
    templateName: string;
    templateIndex: number;
    title: string;
    summary: string;
    /** Name of the content bucket this post was generated from. */
    bucketName?: string;
    /** Research topic this post was assigned to (from topic research). */
    topic?: string;
    /** Copy for single-slide posts (headline, body, CTA for the one visual). */
    copy: PostSpecCopyFields;
    /**
     * Per-slide copy for carousels. Index 0 = cover, last = end, middle = content slides.
     * When present, `copy` holds the overall post caption/title; each slide uses its own entry.
     */
    slideCopy?: PostSpecCopyFields[];
    schedule: PostSpecSchedule;
    status: PostStatus;
    /** User rating (e.g. 1–5) for performance / repost decisions. */
    rating?: number | null;
    /** When this idea was generated (batch); for filtering and export. */
    batchGeneratedAt?: string | null;
    assetRefs?: {
        hasAssets?: boolean;
        lastGeneratedAt?: string;
    };
}
export interface ContentPlanSnapshot {
    posts: PostSpec[];
    generatedAt: string;
    /** Period this plan is for (YYYY-MM). Used for post-ideas export and month-over-month variety. */
    periodStart?: string;
}
