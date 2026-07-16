import type OpenAI from "openai";
import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { withAiRateLimit } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import type { ContentBucket } from "@majico-xyz/content-strategy";
import { loadPrompt, findBucket, safeJsonParse } from "./prompt-utils.js";
import { sanitizeCarouselSlideCopy } from "./carousel-copy.js";
import type {
  CarouselCopyResponse,
  CarouselPlan,
  CopyPhaseResult,
  SlideCopyResult,
} from "./types.js";

const LOG_PREFIX = "[ContentPlan]";

export interface CarouselPhaseContext {
  client: OpenAI;
  brandProfile: string;
  toneNotes: string;
  buckets: ContentBucket[];
}

/** Phase 3: carousel slide planning + per-slide copy. */
export async function runCarouselPhase(
  copyResults: (CopyPhaseResult | null)[],
  ctx: CarouselPhaseContext
): Promise<Map<number, { plan: CarouselPlan; slides: SlideCopyResult[] }>> {
  const carouselPlanPrompt = loadPrompt("content-plan-carousel-plan");
  const carouselCopyPrompt = loadPrompt("content-plan-carousel-copy");
  const carouselSlidePrompt = loadPrompt("content-plan-carousel-slide");

  const carouselResults = new Map<
    number,
    { plan: CarouselPlan; slides: SlideCopyResult[] }
  >();

  if (!carouselPlanPrompt || !carouselSlidePrompt) {
    return carouselResults;
  }

  const carouselIndices = copyResults
    .map((r, i) => ({ r, i }))
    .filter((x) => x.r?.tpl.type === "carousel");

  if (carouselIndices.length > 0) {
    console.log(
      `${LOG_PREFIX} Phase 3: planning ${carouselIndices.length} carousels...`
    );
  }

  await Promise.all(
    carouselIndices.map(async ({ r, i }) => {
      if (!r) return;
      const bucket = findBucket(r.skeleton.bucketName, ctx.buckets);
      const bucketDesc = bucket
        ? `[${bucket.mixCategory}] "${bucket.name}": ${bucket.description}`
        : (r.skeleton.bucketName ?? "General content");

      const planContent = carouselPlanPrompt
        .replace(/\{\{brandProfile\}\}/g, ctx.brandProfile.slice(0, 1500))
        .replace(/\{\{bucketDescription\}\}/g, bucketDesc)
        .replace(/\{\{angle\}\}/g, r.skeleton.angle ?? "")
        .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes);

      try {
        const planCompletion = await runLoggedChatCompletion({
          client: ctx.client,
          operation: "content_plan_carousel_plan",
          request: {
            model: LLM_MODEL,
            messages: [{ role: "user", content: planContent }],
            response_format: { type: "json_object" },
          },
          execute: () =>
            withAiRateLimit(() =>
              ctx.client.chat.completions.create({
                model: LLM_MODEL,
                messages: [{ role: "user", content: planContent }],
                response_format: { type: "json_object" },
              })
            ),
        });
        recordUsage(
          planCompletion.usage as Parameters<typeof recordUsage>[0],
          "content_plan_carousel_plan",
          LLM_MODEL
        );
        const raw = planCompletion.content?.trim() ?? "";
        const plan = safeJsonParse<CarouselPlan>(raw);
        if (!plan || !Array.isArray(plan.slides) || plan.slides.length < 2) {
          console.warn(`${LOG_PREFIX} Carousel ${i}: failed to parse plan`);
          return;
        }

        const slideCount = Math.min(8, Math.max(3, plan.slideCount));
        const slides = plan.slides.slice(0, slideCount);

        console.log(
          `${LOG_PREFIX} Carousel ${i}: ${slideCount} slides planned`
        );

        let slideCopies: SlideCopyResult[] = [];
        if (carouselCopyPrompt) {
          const slidePlanJson = JSON.stringify(
            slides.map((s) => ({
              slideNumber: s.slideNumber,
              role: s.role,
              topic: s.topic,
            })),
            null,
            2
          );
          const copyContent = carouselCopyPrompt
            .replace(/\{\{brandProfile\}\}/g, ctx.brandProfile.slice(0, 900))
            .replace(/\{\{angle\}\}/g, r.skeleton.angle ?? "")
            .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes)
            .replace(/\{\{postHeadline\}\}/g, r.copy.headline ?? "")
            .replace(/\{\{postBody\}\}/g, r.copy.body ?? "")
            .replace(/\{\{slidePlanJson\}\}/g, slidePlanJson);
          try {
            const completion = await runLoggedChatCompletion({
              client: ctx.client,
              operation: "content_plan_carousel_copy",
              request: {
                model: LLM_MODEL,
                messages: [{ role: "user", content: copyContent }],
                response_format: { type: "json_object" },
              },
              execute: () =>
                withAiRateLimit(() =>
                  ctx.client.chat.completions.create({
                    model: LLM_MODEL,
                    messages: [{ role: "user", content: copyContent }],
                    response_format: { type: "json_object" },
                  })
                ),
            });
            recordUsage(
              completion.usage as Parameters<typeof recordUsage>[0],
              "content_plan_carousel_copy",
              LLM_MODEL
            );
            const copyRaw = completion.content?.trim() ?? "";
            const parsed = safeJsonParse<CarouselCopyResponse>(copyRaw);
            if (parsed?.slides && Array.isArray(parsed.slides)) {
              slideCopies = parsed.slides.slice(0, slideCount);
            }
          } catch (err) {
            logOpenAIError(err, `${LOG_PREFIX} carousel ${i} copy`);
          }
        }

        if (slideCopies.length < slideCount) {
          slideCopies = await Promise.all(
            slides.map(async (slide) => {
              const slideContent = carouselSlidePrompt
                .replace(
                  /\{\{brandProfile\}\}/g,
                  ctx.brandProfile.slice(0, 800)
                )
                .replace(/\{\{angle\}\}/g, r.skeleton.angle ?? "")
                .replace(/\{\{slideRole\}\}/g, slide.role)
                .replace(/\{\{slideTopic\}\}/g, slide.topic)
                .replace(/\{\{slideNumber\}\}/g, String(slide.slideNumber))
                .replace(/\{\{totalSlides\}\}/g, String(slideCount))
                .replace(/\{\{toneNotes\}\}/g, ctx.toneNotes);

              try {
                const completion = await runLoggedChatCompletion({
                  client: ctx.client,
                  operation: "content_plan_carousel_slide",
                  request: {
                    model: LLM_MODEL,
                    messages: [{ role: "user", content: slideContent }],
                    response_format: { type: "json_object" },
                  },
                  execute: () =>
                    withAiRateLimit(() =>
                      ctx.client.chat.completions.create({
                        model: LLM_MODEL,
                        messages: [{ role: "user", content: slideContent }],
                        response_format: { type: "json_object" },
                      })
                    ),
                });
                recordUsage(
                  completion.usage as Parameters<typeof recordUsage>[0],
                  "content_plan_carousel_slide",
                  LLM_MODEL
                );
                const slideRaw = completion.content?.trim() ?? "";
                return safeJsonParse<SlideCopyResult>(slideRaw) ?? {};
              } catch (err) {
                logOpenAIError(err, `${LOG_PREFIX} carousel ${i} slide`);
                return {};
              }
            })
          );
        }

        const normalizedSlides = slides.map((slide, idx) =>
          sanitizeCarouselSlideCopy({
            raw: slideCopies[idx],
            role: slide.role,
            topic: slide.topic,
            angle: r.skeleton.angle ?? "",
            slideNumber: slide.slideNumber,
            totalSlides: slideCount,
            isFinal: idx === slideCount - 1 || slide.role === "end",
          })
        );

        carouselResults.set(i, {
          plan: { ...plan, slideCount },
          slides: normalizedSlides,
        });
      } catch (err) {
        logOpenAIError(err, `${LOG_PREFIX} carousel ${i} plan`);
      }
    })
  );

  return carouselResults;
}
