import OpenAI from "openai";
import { withAiRateLimit } from "@majico-xyz/llm";
import { recordUsage } from "@majico-xyz/llm";
import { LLM_MODEL } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { buildBannedTerms, stripBanned } from "./banned-terms.js";
import { buildFallbackSearchQueries } from "./fallback-search-queries.js";
import { normalizeSearchQuery } from "./normalize-search-query.js";

/**
 * Build search queries from GTM context and niche keywords using the shared LLM.
 * Returns a mix of general web queries and dork-style queries (Reddit, LinkedIn,
 * docs, etc.). Falls back to a deterministic heuristic when the LLM/key is
 * unavailable or the response cannot be parsed.
 */
export async function buildSearchQueries(
  targetMarket: string,
  positioning: string,
  nicheKeywords: string[],
  productName?: string,
  competitors?: string[]
): Promise<string[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackSearchQueries(
      targetMarket,
      positioning,
      nicheKeywords,
      productName,
      competitors
    );
  }

  const banned = buildBannedTerms(productName);
  const cleanedKeywords = nicheKeywords
    .map((k) => stripBanned(k, banned))
    .filter((k) => k.trim().length > 0);

  const payload = {
    targetMarket: stripBanned(targetMarket, banned).slice(0, 300),
    positioning: stripBanned(positioning, banned).slice(0, 300),
    nicheKeywords: cleanedKeywords.slice(0, 12),
    competitors: (competitors ?? []).slice(0, 5),
    year: new Date().getFullYear(),
  };

  const prompt = [
    "You are helping with topic research for a B2B content calendar.",
    "From the input below, generate 8 to 12 web search queries. Use KEYWORD-STYLE phrases only, as someone would type in a search box.",
    "",
    "Requirements:",
    "- Do NOT use sentence fragments or copy full sentences (e.g. no 'is hired to', 'who want to', 'someone who'). Extract short concepts: e.g. use 'research documents' not 'dispersed research and operational documents'.",
    "- Prefer concise terms: 'research and documents', 'compliance workflows', 'pain points'. Avoid long clauses.",
    "- Mix broad discovery (trends, pain points, best practices) with a few dork queries (site:reddit.com, site:linkedin.com/posts, site:news.ycombinator.com).",
    "- Do NOT include the brand/product name. Queries must be 4–12 words, readable as search phrases.",
    "",
    "Input (JSON):",
    JSON.stringify(payload),
    "",
    "Respond with valid JSON only:",
    '{ "queries": ["query one", "query two"] }',
  ].join("\n");

  try {
    const client = new OpenAI({ apiKey });
    const completion = await runLoggedChatCompletion({
      client,
      operation: "content_plan_topic_queries",
      request: {
        model: LLM_MODEL,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_completion_tokens: 4000,
      },
      execute: () =>
        withAiRateLimit(() =>
          client.chat.completions.create({
            model: LLM_MODEL,
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            max_completion_tokens: 4000,
          })
        ),
    });
    recordUsage(
      completion.usage as
        | {
            prompt_tokens: number;
            completion_tokens: number;
            total_tokens?: number;
          }
        | undefined,
      "content_plan_topic_queries",
      LLM_MODEL
    );
    const raw = completion.content?.trim() ?? "";
    if (!raw) {
      return buildFallbackSearchQueries(
        targetMarket,
        positioning,
        nicheKeywords,
        productName,
        competitors
      );
    }
    const parsed = JSON.parse(raw) as { queries?: unknown };
    if (!parsed || !Array.isArray(parsed.queries)) {
      return buildFallbackSearchQueries(
        targetMarket,
        positioning,
        nicheKeywords,
        productName,
        competitors
      );
    }
    const cleaned = parsed.queries
      .filter((q): q is string => typeof q === "string")
      .map((q) => stripBanned(q.slice(0, 200), banned))
      .map((q) => q.replace(/\s{2,}/g, " ").trim())
      .map(normalizeSearchQuery)
      .filter((q) => q.length >= 8);
    if (cleaned.length === 0) {
      return buildFallbackSearchQueries(
        targetMarket,
        positioning,
        nicheKeywords,
        productName,
        competitors
      );
    }
    return cleaned.slice(0, 12);
  } catch {
    return buildFallbackSearchQueries(
      targetMarket,
      positioning,
      nicheKeywords,
      productName,
      competitors
    );
  }
}
