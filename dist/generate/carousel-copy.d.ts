import type { SlideCopyResult } from "./types.js";
export declare function sanitizeCarouselSlideCopy(args: {
    raw: SlideCopyResult | null | undefined;
    role: string;
    topic: string;
    angle: string;
    slideNumber: number;
    totalSlides: number;
    isFinal: boolean;
}): SlideCopyResult;
