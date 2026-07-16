/**
 * Run a lightweight 1-2 query search for a single post's angle/topic.
 * Returns a short snippet summary for prompt injection (max ~800 chars).
 * Uses the same search cache so repeated angles are cheap.
 */
export declare function runPostAngleResearch(angle: string, nicheContext?: string, productName?: string): Promise<string>;
