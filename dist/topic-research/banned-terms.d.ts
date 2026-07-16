export declare const BASE_BANNED_TERMS: readonly ["tweet", "thread", "carousel", "card", "split card", "post template", "post", "template", "linkedin", "x", "tiktok", "instagram", "facebook"];
export declare function escapeRegex(term: string): string;
export declare function buildBannedTerms(productName?: string): string[];
export declare function stripBanned(text: string, banned: string[]): string;
