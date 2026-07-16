/** Max snippet lines in the summary that gets injected into content plan/strategy prompts. */
export declare const SNIPPET_SUMMARY_MAX_CHARS = 8000;
/** Snippets per query to include in the summary (so more of the 91 are visible downstream). */
export declare const SNIPPETS_PER_QUERY_IN_SUMMARY = 10;
/**
 * Summarise raw search results into a compact prompt-friendly text block.
 * Uses simple extraction (no LLM call) to stay fast and token-cheap.
 */
export declare function summariseSnippets(snippetsByQuery: {
    query: string;
    snippets: string[];
}[]): string;
