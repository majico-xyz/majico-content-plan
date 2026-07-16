import type { TopicResearchResult } from "./types.js";
/**
 * Run topic research: execute web searches (with caching) and compile results.
 * @param targetMarket - From GtmBlueprint.targetMarket
 * @param positioning - From GtmBlueprint.positioning
 * @param nicheKeywords - From brief.niche_keywords
 * @param opts - Optional config (productName to strip from queries; competitors for differentiation queries)
 * @returns TopicResearchResult with snippets and a summary for prompt injection
 */
export declare function runTopicResearch(targetMarket: string, positioning: string, nicheKeywords: string[], opts?: {
    productName?: string;
    competitors?: string[];
}): Promise<TopicResearchResult>;
