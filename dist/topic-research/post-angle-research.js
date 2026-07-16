import { webSearchWithCache } from "@majico-xyz/search";
import { buildBannedTerms, escapeRegex, stripBanned } from "./banned-terms.js";
/**
 * Run a lightweight 1-2 query search for a single post's angle/topic.
 * Returns a short snippet summary for prompt injection (max ~800 chars).
 * Uses the same search cache so repeated angles are cheap.
 */
export async function runPostAngleResearch(angle, nicheContext, productName) {
    if (!angle || angle.length < 5)
        return "";
    const banned = buildBannedTerms(productName);
    // Derive a topic-oriented fragment from the angle:
    // - strip punctuation
    // - remove funnel-stage labels and format words (tweet, thread, carousel, etc.)
    // - avoid over-emphasising channel/post type; focus on problem/benefit keywords.
    const RAW_FORMAT_TERMS = [
        "tweet",
        "thread",
        "carousel",
        "post",
        "card",
        "ladder",
        "playbook",
        "comment",
        "psr",
    ];
    const RAW_STAGE_TERMS = ["tofu", "mofu", "bofu"];
    const STOP_WORDS = new Set([
        "and",
        "or",
        "for",
        "with",
        "from",
        "into",
        "across",
        "about",
        "around",
        "showing",
        "step",
        "steps",
        "quick",
        "how",
        "when",
        "versus",
        "vs",
        "single",
        "ready",
        "checklist",
        "example",
        "examples",
        "snapshot",
        "before",
        "after",
    ]);
    const cleanedAngle = angle
        .slice(0, 160)
        .replace(/[^\w\s]/g, " ")
        .toLowerCase();
    const noStages = RAW_STAGE_TERMS.reduce((txt, term) => txt.replace(new RegExp(`\\b${escapeRegex(term)}\\b`, "gi"), " "), cleanedAngle);
    const noFormats = RAW_FORMAT_TERMS.reduce((txt, term) => txt.replace(new RegExp(`\\b${escapeRegex(term)}\\b`, "gi"), " "), noStages);
    const topicish = stripBanned(noFormats.replace(/\s{2,}/g, " ").trim(), banned);
    // Collapse to a compact, keyword-style fragment instead of a full narrative sentence.
    const tokens = topicish
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length > 3 &&
        !STOP_WORDS.has(t) &&
        !RAW_FORMAT_TERMS.includes(t) &&
        !RAW_STAGE_TERMS.includes(t));
    const keywordFragment = tokens.slice(0, 6).join(" ");
    const short = keywordFragment ||
        topicish ||
        stripBanned(angle
            .slice(0, 80)
            .replace(/[^\w\s]/g, "")
            .trim(), banned);
    const year = new Date().getFullYear();
    const base = short || nicheContext || "";
    if (!base)
        return "";
    const contextFragment = nicheContext
        ? stripBanned(nicheContext.slice(0, 40), banned)
        : "";
    const queries = [
        `${base} challenges ${year}`,
        `${base} best practices`,
        contextFragment ? `${base} ${contextFragment}` : "",
    ].filter(Boolean);
    try {
        const settled = await Promise.allSettled(queries.map((q) => webSearchWithCache(q)));
        const lines = [];
        for (let i = 0; i < queries.length; i++) {
            const r = settled[i];
            const results = r.status === "fulfilled" ? r.value : [];
            for (const sr of results.slice(0, 3)) {
                lines.push(`- ${sr.title}: ${sr.snippet}`.slice(0, 200));
            }
        }
        return lines.join("\n").slice(0, 800);
    }
    catch {
        return "";
    }
}
