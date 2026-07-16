import { describe, expect, it } from "vitest";
import { sanitizeCarouselSlideCopy } from "./carousel-copy.js";

describe("sanitizeCarouselSlideCopy", () => {
  it("uses cover/end fallbacks and default CTAs by role", () => {
    const cover = sanitizeCarouselSlideCopy({
      raw: { headline: "Hi", body: "", cta: "" },
      role: "COVER",
      topic: "",
      angle: "Fix onboarding drop-off",
      slideNumber: 1,
      totalSlides: 4,
      isFinal: false,
    });
    expect(cover.headline).toBe("Fix onboarding drop-off");
    expect(cover.body).toContain("Swipe");
    expect(cover.cta).toBe("Swipe to learn.");

    const coverDefaultHeadline = sanitizeCarouselSlideCopy({
      raw: null,
      role: "cover",
      topic: "",
      angle: "",
      slideNumber: 1,
      totalSlides: 3,
      isFinal: false,
    });
    expect(coverDefaultHeadline.headline).toBe("The real problem to fix");

    const end = sanitizeCarouselSlideCopy({
      raw: null,
      role: "end",
      topic: "",
      angle: "",
      slideNumber: 4,
      totalSlides: 4,
      isFinal: true,
    });
    expect(end.headline).toBe("What to do next");
    expect(end.body).toContain("Apply one step");
    expect(end.cta).toBe("Save this and share it.");
  });

  it("builds content slide fallbacks from topic or angle", () => {
    const fromTopic = sanitizeCarouselSlideCopy({
      raw: { headline: "??", body: "   ", cta: undefined },
      role: "content",
      topic: "Use staged diffs",
      angle: "Ship reliable refactors",
      slideNumber: 2,
      totalSlides: 5,
      isFinal: false,
    });
    expect(fromTopic.headline).toBe("Use staged diffs");
    expect(fromTopic.body).toContain("Action point 2");

    const fromAngle = sanitizeCarouselSlideCopy({
      raw: undefined,
      role: "content",
      topic: "",
      angle: "Automate review gates",
      slideNumber: 3,
      totalSlides: 5,
      isFinal: false,
    });
    expect(fromAngle.body).toContain("Core idea 3 of 5");
    expect(fromAngle.cta).toBeUndefined();

    const defaultBody = sanitizeCarouselSlideCopy({
      raw: { headline: "ok headline here", body: "", cta: "Custom" },
      role: "content",
      topic: "",
      angle: "",
      slideNumber: 2,
      totalSlides: 4,
      isFinal: false,
    });
    expect(defaultBody.body).toBe("Concrete step you can apply immediately.");
  });

  it("normalizes sentences and clamps short headlines", () => {
    const result = sanitizeCarouselSlideCopy({
      raw: {
        headline: "  Valid headline with enough length  ",
        body: "needs punctuation",
        cta: "Tap",
      },
      role: "content",
      topic: "Topic",
      angle: "Angle",
      slideNumber: 2,
      totalSlides: 3,
      isFinal: true,
    });
    expect(result.headline!.length).toBeGreaterThanOrEqual(8);
    expect(result.body!.endsWith(".")).toBe(true);
    expect(result.cta).toBe("Tap");
  });

  it("returns empty normalized body before fallback", () => {
    const result = sanitizeCarouselSlideCopy({
      raw: { headline: "Long enough headline", body: "   ", cta: "" },
      role: "content",
      topic: "Topic",
      angle: "",
      slideNumber: 2,
      totalSlides: 3,
      isFinal: false,
    });
    expect(result.body).toContain("Action point 2");
  });

  it("preserves body text that already ends with punctuation", () => {
    const result = sanitizeCarouselSlideCopy({
      raw: { headline: "Long enough headline", body: "Already done!", cta: "" },
      role: "content",
      topic: "Topic",
      angle: "",
      slideNumber: 2,
      totalSlides: 3,
      isFinal: false,
    });
    expect(result.body).toBe("Already done!");
  });
});
