import { describe, expect, it } from "vitest";
import { sanitizeCarouselSlideCopy } from "./generate.js";

describe("sanitizeCarouselSlideCopy", () => {
  it("fills weak slide copy with clear fallbacks", () => {
    const result = sanitizeCarouselSlideCopy({
      raw: { headline: "?", body: "", cta: "" },
      role: "content",
      topic: "Use staged diffs to review only real changes",
      angle: "Ship reliable refactors with local agents",
      slideNumber: 3,
      totalSlides: 6,
      isFinal: false,
    });

    expect(result.headline).toBeTruthy();
    expect(result.body).toBeTruthy();
    expect((result.headline ?? "").length).toBeGreaterThanOrEqual(8);
    expect((result.body ?? "").length).toBeGreaterThan(0);
    expect(result.cta).toBeUndefined();
  });

  it("ensures final slide always has CTA", () => {
    const result = sanitizeCarouselSlideCopy({
      raw: { headline: "Wrap up", body: "Do this today", cta: "" },
      role: "end",
      topic: "Apply one workflow improvement this week",
      angle: "Reliable automation playbook",
      slideNumber: 5,
      totalSlides: 5,
      isFinal: true,
    });

    expect(result.cta).toBeTruthy();
  });
});
