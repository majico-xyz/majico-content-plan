import OpenAI from "openai";
import { webSearchWithCache, type WebSearchResult } from "@majico-xyz/search";
import { withAiRateLimit } from "@majico-xyz/llm";
import { buildSearchQueries } from "./build-search-queries.js";
import { summariseSnippets } from "./snippet-summary.js";
import { extractTopicsFromChunk } from "./topic-extraction.js";
import type { TopicResearchResult } from "./types.js";

const LOG_PREFIX = "[TopicResearch]";

/**
 * Run topic research: execute web searches (with caching) and compile results.
 * @param targetMarket - From GtmBlueprint.targetMarket
 * @param positioning - From GtmBlueprint.positioning
 * @param nicheKeywords - From brief.niche_keywords
 * @param opts - Optional config (productName to strip from queries; competitors for differentiation queries)
 * @returns TopicResearchResult with snippets and a summary for prompt injection
 */
export async function runTopicResearch(
  targetMarket: string,
  positioning: string,
  nicheKeywords: string[],
  opts?: { productName?: string; competitors?: string[] }
): Promise<TopicResearchResult> {
  const queries = await buildSearchQueries(
    targetMarket,
    positioning,
    nicheKeywords,
    opts?.productName,
    opts?.competitors
  );
  if (queries.length === 0) {
    console.warn(`${LOG_PREFIX} No queries built — skipping topic research`);
    return { snippetsByQuery: [], summary: "" };
  }

  console.log(
    `${LOG_PREFIX} Running ${queries.length} search queries for topic research`
  );
  queries.forEach((q, i) => {
    console.log(`${LOG_PREFIX} query ${i + 1}/${queries.length}: ${q}`);
  });

  const settled = await Promise.allSettled(
    queries.map((q) => webSearchWithCache(q))
  );

  const snippetsByQuery: { query: string; snippets: string[] }[] = [];
  for (let i = 0; i < queries.length; i++) {
    const r = settled[i]!;
    const results: WebSearchResult[] = r.status === "fulfilled" ? r.value : [];
    snippetsByQuery.push({
      query: queries[i]!,
      snippets: results.map((sr) => `${sr.title}: ${sr.snippet}`),
    });
  }

  const totalSnippets = snippetsByQuery.reduce(
    (a, g) => a + g.snippets.length,
    0
  );

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  // When no API key is available, fall back to a simple text summary.
  if (!apiKey || totalSnippets === 0) {
    const summary = summariseSnippets(snippetsByQuery);
    console.log(
      `${LOG_PREFIX} Topic research complete — ${totalSnippets} total snippets (no LLM topic pass)`
    );
    return { snippetsByQuery, summary };
  }

  /**
   * Topic extraction: run all chunks through the rate limit queue in parallel.
   * The queue (withAiRateLimit) respects RPM so we stay within limits while
   * allowing multiple extractions to run concurrently and save time.
   */
  const client = new OpenAI({ apiKey });
  const allSnippets = snippetsByQuery.flatMap((g) => g.snippets);
  const CHUNK_SIZE = 5;
  const chunks: string[][] = [];
  for (let i = 0; i < allSnippets.length; i += CHUNK_SIZE) {
    chunks.push(allSnippets.slice(i, i + CHUNK_SIZE));
  }
  const chunkCount = chunks.length;
  console.log(
    `${LOG_PREFIX} Topic extraction: ${allSnippets.length} snippets → ${chunkCount} batches of max ${CHUNK_SIZE}; running batches in parallel (rate-limited), then dedupe`
  );
  const chunkSettled = await Promise.allSettled(
    chunks.map((chunk) =>
      withAiRateLimit(() => extractTopicsFromChunk(client, chunk))
    )
  );
  const topicSets: string[][] = [];
  let chunkSuccessCount = 0;
  let chunkFailureCount = 0;
  chunkSettled.forEach((result, idx) => {
    if (result.status === "fulfilled" && result.value.length > 0) {
      topicSets.push(result.value);
      chunkSuccessCount += 1;
      console.log(
        `${LOG_PREFIX} Chunk ${idx + 1}/${chunkCount} topics: ${result.value.map((t) => `"${t}"`).join(", ")}`
      );
    } else if (result.status === "rejected") {
      chunkFailureCount += 1;
      console.warn(
        `${LOG_PREFIX} Topic chunk ${idx + 1}/${chunkCount} failed:`,
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason)
      );
    }
  });
  const totalRawTopics = topicSets.reduce((sum, set) => sum + set.length, 0);
  console.log(
    `${LOG_PREFIX} Batches done: ${chunkSuccessCount} produced topics, ${chunkFailureCount} failed, ${totalRawTopics} raw topics → dedupe`
  );

  const seen = new Set<string>();
  const mergedTopics: string[] = [];
  for (const topics of topicSets) {
    for (const t of topics) {
      const key = t.toLowerCase().replace(/\s+/g, " ").trim();
      if (!key) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      mergedTopics.push(t);
      if (mergedTopics.length >= 40) break;
    }
    if (mergedTopics.length >= 40) break;
  }

  console.log(
    `${LOG_PREFIX} Deduped topics (${mergedTopics.length}): ${mergedTopics.map((t) => `"${t}"`).join(", ")}`
  );

  const topicsSummary =
    mergedTopics.length > 0
      ? [
          "Priority topics from web research (deduped):",
          ...mergedTopics.map((t, i) => `${i + 1}. ${t}`),
        ].join("\n")
      : "";

  // Only the deduped topics list is injected into content strategy (and stored for content plan).
  // Snippet excerpts are not passed; they were used only to extract these topics.
  const summary = topicsSummary.slice(0, 8000);
  console.log(
    `${LOG_PREFIX} Summary for content strategy: deduped topics only, ${summary.length} chars`
  );
  console.log(
    `${LOG_PREFIX} Topic research complete — ${totalSnippets} total snippets, ${mergedTopics.length} deduped topics`
  );

  return { snippetsByQuery, summary, topics: mergedTopics };
}
