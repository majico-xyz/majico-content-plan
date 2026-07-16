import { computePostDates } from "../schedule.js";
import { toInt } from "./prompt-utils.js";
const LOG_PREFIX = "[ContentPlan]";
/** Assemble PostSpec[] from copy and carousel results. */
export function assemblePosts(copyResults, carouselResults, ctx) {
    let posts = copyResults
        .filter((r) => r !== null && !!r.copy.headline && !!r.copy.body)
        .map((r) => {
        const origIdx = copyResults.indexOf(r);
        const carousel = carouselResults.get(origIdx);
        const slideCopy = carousel
            ? carousel.slides.map((sc) => ({
                headline: sc.headline,
                body: sc.body,
                cta: sc.cta,
            }))
            : undefined;
        const scheduleDate = r.skeleton._slotDate ??
            r.skeleton.schedule?.date;
        return {
            id: String(r.skeleton.id || `${r.tpl.platform}-${r.tpl.type}-${r.idx}`),
            platform: r.tpl.platform,
            contentType: r.tpl.type,
            templateName: r.tpl.name,
            templateIndex: r.idx,
            title: r.copy.title || r.skeleton.angle?.slice(0, 60) || r.tpl.name,
            summary: r.skeleton.angle || r.tpl.description || r.tpl.useCase,
            bucketName: typeof r.skeleton.bucketName === "string"
                ? r.skeleton.bucketName
                : undefined,
            topic: r.skeleton._topic,
            copy: {
                headline: r.copy.headline,
                body: r.copy.body,
                cta: r.copy.cta,
                caption: r.copy.caption,
            },
            slideCopy,
            schedule: {
                week: toInt(r.skeleton.schedule?.week),
                orderInWeek: toInt(r.skeleton.schedule?.orderInWeek),
                date: scheduleDate ?? undefined,
            },
            status: "planned",
            rating: undefined,
            batchGeneratedAt: new Date().toISOString(),
            assetRefs: undefined,
        };
    });
    console.log(`${LOG_PREFIX} Assembled ${posts.length} posts with copy (from ${ctx.skeletonPosts.length} planned)`);
    const usedSlotsPath = ctx.useSlotsPath && ctx.skeletonPosts.some((p) => p._slotDate);
    if (!usedSlotsPath && ctx.startDate && ctx.strategy.cadence) {
        posts = computePostDates(posts, ctx.startDate, ctx.strategy.cadence);
        console.log(`${LOG_PREFIX} Dates computed from startDate=${ctx.startDate}`);
    }
    return {
        posts,
        generatedAt: new Date().toISOString(),
        ...(ctx.periodStart ? { periodStart: ctx.periodStart } : {}),
    };
}
