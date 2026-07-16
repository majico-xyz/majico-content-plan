import OpenAI from "openai";
import { withAiRateLimit } from "@majico-xyz/llm";
import { recordUsage } from "@majico-xyz/llm";
import { LLM_MODEL } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";

/**
 * Extract high-level topics from a small chunk of snippets using the shared LLM.
 * Chunk size should be kept small (e.g. 5–8 snippets) to avoid hitting
 * completion limits; this helper is called repeatedly and results are merged.
 */
export async function extractTopicsFromChunk(
  client: OpenAI,
  snippets: string[]
): Promise<string[]> {
  if (snippets.length === 0) return [];

  const template = loadPrompt("content-plan-topics");
  if (!template) return [];

  const snippetsBlock = snippets
    .map((s, i) => `- (${i + 1}) ${s.slice(0, 300)}`)
    .join("\n");
  const prompt = template.replace("{{snippets}}", snippetsBlock);

  const completion = await runLoggedChatCompletion({
    client,
    operation: "content_plan_topic_chunks",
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
    "content_plan_topic_chunks",
    LLM_MODEL
  );

  const raw = completion.content?.trim() ?? "";
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { topics?: unknown };
    if (!parsed || !Array.isArray(parsed.topics)) return [];
    return parsed.topics
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim())
      .filter((t) => t.length >= 4)
      .slice(0, 8);
  } catch {
    return [];
  }
}
