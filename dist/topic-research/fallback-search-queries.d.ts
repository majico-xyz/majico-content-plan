/**
 * Heuristic (non-LLM) query builder used as a fallback when LLM is unavailable.
 * Keeps behaviour close to the original implementation.
 */
export declare function buildFallbackSearchQueries(targetMarket: string, positioning: string, nicheKeywords: string[], productName?: string, competitors?: string[]): string[];
