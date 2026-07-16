import type OpenAI from "openai";
import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { withAiRateLimit } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import type { GtmBlueprint } from "@majico-xyz/gtm";
import type { ContentBucket } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import { runPostAngleResearch } from "../topic-research.js";
import { findBucket, safeJsonParse, toInt } from "./prompt-utils.js";
import type { CopyPhaseResult, CopyResult, SkeletonPost } from "./types.js";

const LOG_PREFIX = "[ContentPlan]";

export interface CopyPhaseContext {
  client: OpenAI;
  copyPrompt: string;
  brandProfile: string;
  toneNotes: string;
  topicResearch: string;
  buckets: ContentBucket[];
  templates: PlatformTemplate[];
  gtm: GtmBlueprint;
  productName?: string;
}

/** Phase 2: per-post research + copy generation. */
export async function runCopyPhase(
  skeletonPosts: SkeletonPost[],
  ctx: CopyPhaseContext
): Promise<(CopyPhaseResult | null)[]> {
  console.log(
    `${LOG_PREFIX} Phase 2: researching & writing copy for ${skeletonPosts.length} posts...`
  );

  const nicheContext = ctx.gtm.positioning.slice(0, 60);

  return Promise.all(
    skeletonPosts.map(async (sp, i) => {
      const idx = toInt(sp.templateIndex);
      const tpl =
        idx !== undefined && idx >= 0 && idx < ctx.templates.length
          ? ctx.templates[idx]
          : undefined;
      if (!tpl) {
        console.warn(
          `${LOG_PREFIX} Post ${i}: invalid templateIndex=${sp.templateIndex}`
        );
        return null;
      }

      const bucket = findBucket(sp.bucketName, ctx.buckets);
      const bucketDesc = bucket
        ? `[${bucket.mixCategory}] "${bucket.name}" (${bucket.pillar}, ${bucket.funnelStage}): ${bucket.description}`
        : (sp.bucketName ?? "General content");

      const researchInput = sp._topic ?? sp.angle ?? sp.bucketName ?? "";
      const postResearch = await runPostAngleResearch(
        researchInput,
        nicheContext,
        ctx.productName
      );
      const combinedResearch = postResearch
        ? `${postResearch}\n\n${ctx.topicResearch.slice(0, 1200)}`
        : ctx.topicResearch.slice(0, 2000);

      const assignedTopicBlock = sp._topic
        ? `\nAssigned topic (from research; ground body and headline in this): ${sp._topic}\n`
        : "";

      const postContent = ctx.copyPrompt
        .replace(/\{\{brandProfile\}\}/g, ctx.brandProfile.slice(0, 1500))
        .replace(/\{\{bucketDescription\}\}/g, bucketDesc)
        .replace(/\{\{angle\}\}/g, sp.angle ?? sp.bucketName ?? "")
        .replace(/\{\{assignedTopic\}\}/g, assignedTopicBlock)
        .replace(/\{\{topicResearch\}\}/g, combinedResearch)
        .replace(/\{\{platform\}\}/g, tpl.platform)
        .replace(/\{\{contentType\}\}/g, tpl.type)
        .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes);

      try {
        const completion = await runLoggedChatCompletion({
          client: ctx.client,
          operation: "content_plan_copy",
          request: {
            model: LLM_MODEL,
            messages: [{ role: "user", content: postContent }],
            response_format: { type: "json_object" },
          },
          execute: () =>
            withAiRateLimit(() =>
              ctx.client.chat.completions.create({
                model: LLM_MODEL,
                messages: [{ role: "user", content: postContent }],
                response_format: { type: "json_object" },
              })
            ),
        });
        recordUsage(
          completion.usage as Parameters<typeof recordUsage>[0],
          "content_plan_copy",
          LLM_MODEL
        );
        const raw = completion.content?.trim() ?? "";
        const copy = safeJsonParse<CopyResult>(raw);
        if (!copy) {
          console.warn(
            `${LOG_PREFIX} Post ${i}: failed to parse copy; raw length=${raw.length}`
          );
          return null;
        }
        return { skeleton: sp, tpl, idx: idx!, copy };
      } catch (err) {
        logOpenAIError(err, `${LOG_PREFIX} post ${i}`);
        return null;
      }
    })
  );
}
