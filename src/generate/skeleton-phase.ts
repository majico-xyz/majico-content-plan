import type OpenAI from "openai";
import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { withAiRateLimit } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import { computeSlotsForMonth, assignTopicsToSlots } from "../schedule.js";
import { loadPrompt, safeJsonParse, toInt } from "./prompt-utils.js";
import type { SkeletonPost } from "./types.js";

const LOG_PREFIX = "[ContentPlan]";

export interface SkeletonPhaseContext {
  client: OpenAI;
  strategy: ContentStrategy;
  templates: PlatformTemplate[];
  skeletonPrompt: string;
  brandProfile: string;
  bucketsSummary: string;
  toneNotes: string;
  topicResearch: string;
  jtbdSummary: string;
  templatesSummary: string;
  useSlotsPath: boolean;
  startDate?: string;
  topicResearchTopics?: string[];
  periodStart?: string;
}

/**
 * Phase 1: generate skeleton posts (slots-driven or free-form).
 * Returns null on hard failure; empty array triggers free-form fallback when slots path fails softly.
 */
export async function runSkeletonPhase(
  ctx: SkeletonPhaseContext
): Promise<SkeletonPost[] | null> {
  let skeletonPosts: SkeletonPost[] = [];

  if (ctx.useSlotsPath) {
    const slots = computeSlotsForMonth(ctx.startDate!, ctx.strategy.cadence, 4);
    const slotWithTopics = assignTopicsToSlots(slots, ctx.topicResearchTopics!);
    const slotsJson = JSON.stringify(
      slotWithTopics.map((s) => ({
        date: s.date,
        platform: s.platform,
        topic: s.topic,
      })),
      null,
      2
    );
    const skeletonFromSlotsPrompt = loadPrompt(
      "content-plan-skeleton-from-slots"
    );
    if (!skeletonFromSlotsPrompt) {
      console.warn(
        `${LOG_PREFIX} content-plan-skeleton-from-slots prompt missing; falling back to free-form skeleton`
      );
      skeletonPosts = [];
    } else {
      const skeletonFromSlotsContent = skeletonFromSlotsPrompt
        .replace(/\{\{brandProfile\}\}/g, ctx.brandProfile)
        .replace(/\{\{contentBuckets\}\}/g, ctx.bucketsSummary)
        .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes)
        .replace(/\{\{jtbdSummary\}\}/g, ctx.jtbdSummary)
        .replace(/\{\{templates\}\}/g, ctx.templatesSummary)
        .replace(/\{\{slotsJson\}\}/g, slotsJson);

      try {
        console.log(
          `${LOG_PREFIX} Phase 1 (slots): ${slotWithTopics.length} slots, generating bucket/angle/template...`
        );
        const completion = await runLoggedChatCompletion({
          client: ctx.client,
          operation: "content_plan_skeleton_from_slots",
          request: {
            model: LLM_MODEL,
            messages: [{ role: "user", content: skeletonFromSlotsContent }],
            response_format: { type: "json_object" },
          },
          execute: () =>
            withAiRateLimit(() =>
              ctx.client.chat.completions.create({
                model: LLM_MODEL,
                messages: [{ role: "user", content: skeletonFromSlotsContent }],
                response_format: { type: "json_object" },
              })
            ),
        });
        recordUsage(
          completion.usage as Parameters<typeof recordUsage>[0],
          "content_plan_skeleton_from_slots",
          LLM_MODEL
        );
        const raw = completion.content?.trim() ?? "";
        const parsed = safeJsonParse<{
          posts: Array<{
            bucketName?: string;
            angle?: string;
            templateIndex?: number;
          }>;
        }>(raw);
        if (
          !parsed ||
          !Array.isArray(parsed.posts) ||
          parsed.posts.length !== slotWithTopics.length
        ) {
          console.warn(
            `${LOG_PREFIX} Skeleton-from-slots post count mismatch; expected ${slotWithTopics.length}, got ${parsed?.posts?.length ?? 0}`
          );
          return null;
        }
        skeletonPosts = slotWithTopics.map((slot, i) => {
          const res = parsed.posts[i]!;
          const idx = toInt(res.templateIndex);
          const tpl =
            idx !== undefined && idx >= 0 && idx < ctx.templates.length
              ? ctx.templates[idx]
              : ctx.templates[0];
          return {
            id: `post-${i + 1}`,
            platform: slot.platform,
            contentType: tpl?.type ?? "short_post",
            templateIndex: idx ?? 0,
            bucketName: res.bucketName,
            angle: res.angle,
            schedule: {
              week: slot.week,
              orderInWeek: slot.orderInWeek,
              date: slot.date,
            },
            _slotDate: slot.date,
            _topic: slot.topic,
          };
        });
        console.log(
          `${LOG_PREFIX} Skeleton (slots): ${skeletonPosts.length} posts for period ${ctx.periodStart}`
        );
      } catch (err) {
        logOpenAIError(err, `${LOG_PREFIX} skeleton-from-slots`);
        return null;
      }
    }
  }

  if (!ctx.useSlotsPath || skeletonPosts.length === 0) {
    const skeletonContent = ctx.skeletonPrompt
      .replace(/\{\{brandProfile\}\}/g, ctx.brandProfile)
      .replace(/\{\{contentBuckets\}\}/g, ctx.bucketsSummary)
      .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes)
      .replace(/\{\{topicResearch\}\}/g, ctx.topicResearch)
      .replace(/\{\{jtbdSummary\}\}/g, ctx.jtbdSummary)
      .replace(/\{\{templates\}\}/g, ctx.templatesSummary);

    try {
      console.log(`${LOG_PREFIX} Phase 1: generating skeleton...`);
      const completion = await runLoggedChatCompletion({
        client: ctx.client,
        operation: "content_plan_skeleton",
        request: {
          model: LLM_MODEL,
          messages: [{ role: "user", content: skeletonContent }],
          response_format: { type: "json_object" },
        },
        execute: () =>
          withAiRateLimit(() =>
            ctx.client.chat.completions.create({
              model: LLM_MODEL,
              messages: [{ role: "user", content: skeletonContent }],
              response_format: { type: "json_object" },
            })
          ),
      });
      recordUsage(
        completion.usage as Parameters<typeof recordUsage>[0],
        "content_plan_skeleton",
        LLM_MODEL
      );
      const raw = completion.content?.trim() ?? "";
      const parsed = safeJsonParse<{ posts: SkeletonPost[] }>(raw);
      if (
        !parsed ||
        !Array.isArray(parsed.posts) ||
        parsed.posts.length === 0
      ) {
        console.warn(
          `${LOG_PREFIX} Skeleton returned no posts; raw length=${raw.length}`
        );
        return null;
      }
      skeletonPosts = parsed.posts.slice(0, 30);
      console.log(
        `${LOG_PREFIX} Skeleton: ${skeletonPosts.length} posts planned`
      );
    } catch (err) {
      logOpenAIError(err, `${LOG_PREFIX} skeleton`);
      return null;
    }
  }

  return skeletonPosts;
}
