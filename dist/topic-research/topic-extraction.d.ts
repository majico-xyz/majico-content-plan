import OpenAI from "openai";
/**
 * Extract high-level topics from a small chunk of snippets using the shared LLM.
 * Chunk size should be kept small (e.g. 5–8 snippets) to avoid hitting
 * completion limits; this helper is called repeatedly and results are merged.
 */
export declare function extractTopicsFromChunk(client: OpenAI, snippets: string[]): Promise<string[]>;
