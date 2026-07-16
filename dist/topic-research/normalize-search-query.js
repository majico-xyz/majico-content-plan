/**
 * Normalize a search query: strip sentence fragments and shorten verbose phrases
 * so queries read like keyword search input, not pasted sentences.
 */
export function normalizeSearchQuery(q) {
    let s = q.trim().replace(/\s{2,}/g, " ");
    const fragmentPrefixes = [
        /^\s*is\s+hired\s+to\s+/i,
        /^\s*who\s+(?:want|need)\s+to\s+/i,
        /^\s*someone\s+who\s+/i,
        /^\s*someone\s+that\s+/i,
        /^\s*teams?\s+that\s+/i,
        /^\s*users?\s+who\s+/i,
        /^\s*people\s+who\s+/i,
        /^\s*to\s+convert\s+/i,
        /^\s*compared\s+to\s+/i,
        /^\s*versus\s+/i,
    ];
    for (const re of fragmentPrefixes) {
        s = s.replace(re, " ").trim();
    }
    const shorten = [
        [
            /dispersed\s+research\s+and\s+operational\s+documents/gi,
            "research documents",
        ],
        [/research\s+and\s+operational\s+documents/gi, "research documents"],
        [
            /regulated\s+mid\s+market\s+and\s+SMB\s+companies?/gi,
            "regulated companies",
        ],
        [/mid\s+market\s+and\s+SMB/gi, "mid market"],
    ];
    for (const [re, replacement] of shorten) {
        s = s.replace(re, replacement);
    }
    return s.replace(/\s{2,}/g, " ").trim();
}
