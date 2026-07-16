export const BASE_BANNED_TERMS = [
    "tweet",
    "thread",
    "carousel",
    "card",
    "split card",
    "post template",
    "post",
    "template",
    "linkedin",
    "x",
    "tiktok",
    "instagram",
    "facebook",
];
export function escapeRegex(term) {
    return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
export function buildBannedTerms(productName) {
    const terms = new Set(BASE_BANNED_TERMS.map((t) => t.toLowerCase()));
    if (productName) {
        const lower = productName.toLowerCase().trim();
        if (lower) {
            terms.add(lower);
            for (const part of lower.split(/\s+/)) {
                if (part.length > 2)
                    terms.add(part);
            }
        }
    }
    return Array.from(terms);
}
export function stripBanned(text, banned) {
    if (!text)
        return text;
    let out = text;
    for (const term of banned) {
        const escaped = escapeRegex(term);
        const re = new RegExp(`\\b${escaped}\\b`, "gi");
        out = out.replace(re, " ");
    }
    return out.replace(/\s{2,}/g, " ").trim();
}
