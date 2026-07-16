/**
 * Normalize a search query: strip sentence fragments and shorten verbose phrases
 * so queries read like keyword search input, not pasted sentences.
 */
export declare function normalizeSearchQuery(q: string): string;
