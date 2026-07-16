/**
 * Topic research for content calendar: web search + Google dorking to find
 * trending conversations, pain points, and angles in the brand's niche.
 * Results feed into both content strategy (buckets) and content plan (calendar).
 */

export type { TopicResearchResult } from "./topic-research/types.js";
export {
  BASE_BANNED_TERMS,
  escapeRegex,
  buildBannedTerms,
  stripBanned,
} from "./topic-research/banned-terms.js";
export { normalizeSearchQuery } from "./topic-research/normalize-search-query.js";
export { buildFallbackSearchQueries } from "./topic-research/fallback-search-queries.js";
export { runTopicResearch } from "./topic-research/run-topic-research.js";
export { runPostAngleResearch } from "./topic-research/post-angle-research.js";
