import type { GtmBlueprint } from "@majico-xyz/gtm";
import { extractJsonFromModelText } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import type {
  ContentStrategy,
  ContentBucket,
} from "@majico-xyz/content-strategy";

export { loadPrompt };

/** Strip markdown fences, thinking prose, and parse JSON. */
export function safeJsonParse<T = unknown>(raw: string): T | null {
  const extracted = extractJsonFromModelText(raw);
  if (!extracted) return null;
  try {
    return JSON.parse(extracted) as T;
  } catch {
    /* v8 ignore next */
    return null;
  }
}

/** Build a brand profile string for prompt injection. */
export function buildBrandProfile(
  gtm: GtmBlueprint,
  strategy: ContentStrategy,
  productName?: string,
  extras?: {
    brandStory?: string | null;
    brandMdExcerpt?: string | null;
    oneLiner?: string | null;
    researchSynthesis?: string | null;
  }
): string {
  const lines: string[] = [];
  if (productName) lines.push(`Product: ${productName}`);
  if (extras?.oneLiner?.trim()) {
    lines.push(`One-liner: ${extras.oneLiner.trim().slice(0, 400)}`);
  }
  if (extras?.brandStory?.trim()) {
    lines.push(`Brand story: ${extras.brandStory.trim().slice(0, 600)}`);
  }
  if (extras?.brandMdExcerpt?.trim()) {
    lines.push(
      `Brand guidelines excerpt:\n${extras.brandMdExcerpt.trim().slice(0, 1500)}`
    );
  }
  if (extras?.researchSynthesis?.trim()) {
    lines.push(
      `Market research:\n${extras.researchSynthesis.trim().slice(0, 1200)}`
    );
  }
  lines.push(`Target market: ${gtm.targetMarket.slice(0, 400)}`);
  lines.push(`Positioning: ${gtm.positioning.slice(0, 400)}`);
  lines.push(`Primary channel: ${gtm.primaryChannel}`);
  if (gtm.supportingChannels?.length) {
    lines.push(`Supporting channels: ${gtm.supportingChannels.join(", ")}`);
  }
  const pillars = Array.isArray(strategy.contentPillars)
    ? strategy.contentPillars.filter(
        (pillar): pillar is string =>
          typeof pillar === "string" && pillar.trim().length > 0
      )
    : [];
  if (pillars.length > 0) {
    lines.push(`Content pillars: ${pillars.join(", ")}`);
  }
  return lines.join("\n");
}

/** Build a bucket summary for prompt injection. */
export function buildBucketsSummary(buckets: ContentBucket[]): string {
  return buckets
    .map(
      (b, i) =>
        `${i}: [${b.mixCategory}] "${b.name}" (${b.pillar}, ${b.funnelStage})` +
        `: ${b.description}` +
        (b.exampleAngles.length > 0
          ? ` Angles: ${b.exampleAngles.join("; ")}`
          : "")
    )
    .join("\n");
}

/** Find a bucket by name from the list. */
export function findBucket(
  name: string | undefined,
  buckets: ContentBucket[]
): ContentBucket | undefined {
  if (!name) return undefined;
  const lower = name.toLowerCase().trim();
  return buckets.find((b) => b.name.toLowerCase().trim() === lower);
}

/** Coerce a value to a finite integer, or undefined. */
export function toInt(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  if (typeof v === "string") {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}
