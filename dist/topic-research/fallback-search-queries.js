import { buildBannedTerms, stripBanned } from "./banned-terms.js";
/**
 * Heuristic (non-LLM) query builder used as a fallback when LLM is unavailable.
 * Keeps behaviour close to the original implementation.
 */
export function buildFallbackSearchQueries(targetMarket, positioning, nicheKeywords, productName, competitors) {
    const banned = buildBannedTerms(productName);
    const cleanedKeywords = nicheKeywords
        .map((k) => stripBanned(k, banned))
        .filter((k) => k.trim().length > 0);
    const kwSlice = cleanedKeywords.slice(0, 5);
    const kwPhrase = kwSlice.join(" ");
    const shortMarket = stripBanned(targetMarket.slice(0, 80).split(".")[0].trim(), banned);
    const shortPos = stripBanned(positioning.slice(0, 80).split(".")[0].trim(), banned);
    const queries = [];
    const year = new Date().getFullYear();
    const nextYear = year + 1;
    if (kwPhrase) {
        queries.push(`${kwPhrase} trends challenges ${year} ${nextYear}`);
        queries.push(`${kwPhrase} best practices tips`);
    }
    if (shortMarket) {
        queries.push(`${shortMarket} pain points common problems`);
    }
    if (shortPos) {
        queries.push(`${shortPos} thought leadership insights`);
    }
    if (kwPhrase) {
        queries.push(`site:reddit.com ${kwPhrase}`);
        queries.push(`site:linkedin.com/posts ${kwPhrase} insights`);
    }
    if (shortMarket) {
        queries.push(`site:reddit.com ${shortMarket} frustrations`);
        queries.push(`site:news.ycombinator.com ${shortMarket}`);
    }
    if (Array.isArray(competitors) &&
        competitors.length > 0 &&
        (shortMarket || shortPos)) {
        const compSlice = competitors
            .map((c) => stripBanned(c.slice(0, 30), banned))
            .filter((c) => c.length > 0)
            .slice(0, 3);
        if (compSlice.length > 0) {
            const compPhrase = compSlice.join(" ");
            if (shortMarket)
                queries.push(`${shortMarket} vs ${compPhrase} alternatives`);
            if (shortPos)
                queries.push(`${shortPos} compared to ${compPhrase}`);
        }
    }
    return queries.slice(0, 10);
}
