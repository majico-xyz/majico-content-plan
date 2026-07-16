/**
 * Build search queries from GTM context and niche keywords using the shared LLM.
 * Returns a mix of general web queries and dork-style queries (Reddit, LinkedIn,
 * docs, etc.). Falls back to a deterministic heuristic when the LLM/key is
 * unavailable or the response cannot be parsed.
 */
export declare function buildSearchQueries(targetMarket: string, positioning: string, nicheKeywords: string[], productName?: string, competitors?: string[]): Promise<string[]>;
