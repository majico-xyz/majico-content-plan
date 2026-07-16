import type { GtmBlueprint } from "@majico-xyz/gtm";
import { loadPrompt } from "@majico-xyz/llm";
import type { ContentStrategy, ContentBucket } from "@majico-xyz/content-strategy";
export { loadPrompt };
/** Strip markdown fences, thinking prose, and parse JSON. */
export declare function safeJsonParse<T = unknown>(raw: string): T | null;
/** Build a brand profile string for prompt injection. */
export declare function buildBrandProfile(gtm: GtmBlueprint, strategy: ContentStrategy, productName?: string, extras?: {
    brandStory?: string | null;
    brandMdExcerpt?: string | null;
    oneLiner?: string | null;
    researchSynthesis?: string | null;
}): string;
/** Build a bucket summary for prompt injection. */
export declare function buildBucketsSummary(buckets: ContentBucket[]): string;
/** Find a bucket by name from the list. */
export declare function findBucket(name: string | undefined, buckets: ContentBucket[]): ContentBucket | undefined;
/** Coerce a value to a finite integer, or undefined. */
export declare function toInt(v: unknown): number | undefined;
