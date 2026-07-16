/** Max snippet lines in the summary that gets injected into content plan/strategy prompts. */
export const SNIPPET_SUMMARY_MAX_CHARS = 8000;

/** Snippets per query to include in the summary (so more of the 91 are visible downstream). */
export const SNIPPETS_PER_QUERY_IN_SUMMARY = 10;

/**
 * Summarise raw search results into a compact prompt-friendly text block.
 * Uses simple extraction (no LLM call) to stay fast and token-cheap.
 */
export function summariseSnippets(
  snippetsByQuery: { query: string; snippets: string[] }[]
): string {
  const lines: string[] = [];
  for (const group of snippetsByQuery) {
    if (group.snippets.length === 0) continue;
    lines.push(`[${group.query}]`);
    for (const s of group.snippets.slice(0, SNIPPETS_PER_QUERY_IN_SUMMARY)) {
      lines.push(`- ${s.slice(0, 250)}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim().slice(0, SNIPPET_SUMMARY_MAX_CHARS);
}
