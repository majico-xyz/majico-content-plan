function normalizeSentence(value) {
    const trimmed = value.trim().replace(/\s+/g, " ");
    if (!trimmed)
        return "";
    return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}
function clampHeadline(value, fallback) {
    const cleaned = value.trim().replace(/\s+/g, " ");
    if (cleaned.length >= 8)
        return cleaned.slice(0, 140);
    return fallback.slice(0, 140);
}
function buildSlideFallbackBody(opts) {
    const topic = opts.topic.trim();
    const angle = opts.angle.trim();
    if (opts.role === "cover") {
        return "Swipe to get the practical breakdown and real examples.";
    }
    if (opts.role === "end") {
        return "Apply one step today, then save this post for your workflow.";
    }
    if (topic) {
        return normalizeSentence(`Action point ${opts.slideNumber}: ${topic}`);
    }
    if (angle) {
        return normalizeSentence(`Core idea ${opts.slideNumber} of ${opts.totalSlides}: ${angle}`);
    }
    return "Concrete step you can apply immediately.";
}
function buildSlideFallbackHeadline(opts) {
    if (opts.role === "cover")
        return opts.angle || "The real problem to fix";
    if (opts.role === "end")
        return "What to do next";
    return opts.topic || `Step ${opts.slideNumber}`;
}
export function sanitizeCarouselSlideCopy(args) {
    const role = args.role.toLowerCase();
    const fallbackHeadline = buildSlideFallbackHeadline({
        role,
        topic: args.topic,
        angle: args.angle,
        slideNumber: args.slideNumber,
    });
    const fallbackBody = buildSlideFallbackBody({
        role,
        topic: args.topic,
        angle: args.angle,
        slideNumber: args.slideNumber,
        totalSlides: args.totalSlides,
    });
    const headline = clampHeadline(args.raw?.headline ?? "", fallbackHeadline);
    const body = normalizeSentence(args.raw?.body ?? "") || fallbackBody;
    const ctaCandidate = (args.raw?.cta ?? "").trim();
    const cta = args.isFinal
        ? ctaCandidate || "Save this and share it."
        : role === "cover"
            ? ctaCandidate || "Swipe to learn."
            : undefined;
    return { headline, body, cta };
}
