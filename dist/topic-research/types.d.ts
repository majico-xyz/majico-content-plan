export interface TopicResearchResult {
    /** Raw search snippets grouped by query. */
    snippetsByQuery: {
        query: string;
        snippets: string[];
    }[];
    /** Summarised text block for injection into LLM prompts (topics-first). */
    summary: string;
    /** Normalised topic strings extracted from snippets (deduped, optional). */
    topics?: string[];
}
