import { describe, expect, it, vi } from "vitest";
import type { ContentStrategy } from "@majico-xyz/content-strategy";
import type { PlatformTemplate } from "@majico-xyz/content-templates";
import { assemblePosts } from "./assemble-posts.js";
import type { CopyPhaseResult, SkeletonPost } from "./types.js";

const tpl: PlatformTemplate = {
  platform: "LinkedIn",
  type: "short_post",
  name: "Tip post",
  description: "Short tip",
  useCase: "Education",
  blocks: [],
};

const skeleton: SkeletonPost = {
  id: "post-1",
  platform: "LinkedIn",
  contentType: "short_post",
  templateIndex: 0,
  bucketName: "Education",
  angle: "Why simple tools win for remote teams",
  schedule: { week: 1, orderInWeek: 0, date: "2026-06-02" },
};

const strategy: ContentStrategy = {
  contentPillars: ["Education"],
  postIdeas: [],
  cadence: { linkedin: "2/week", x: "1/week" },
  toneNotes: "Direct",
  contentBuckets: [],
};

function copyResult(overrides: Partial<CopyPhaseResult> = {}): CopyPhaseResult {
  return {
    skeleton,
    tpl,
    idx: 0,
    copy: {
      headline: "Simple tools win",
      body: "Teams ship faster with fewer moving parts.",
      cta: "Save this",
      caption: "What do you use?",
      title: "Tooling tip",
    },
    ...overrides,
  };
}

describe("assemblePosts", () => {
  it("filters invalid copy and assembles posts with carousel slide copy", () => {
    const valid = copyResult();
    const invalid = copyResult({
      copy: { headline: "", body: "missing headline" },
    });
    const carouselResults = new Map([
      [
        2,
        {
          plan: { slideCount: 2 },
          slides: [{ headline: "Slide 1", body: "Body 1", cta: "Swipe" }],
        },
      ],
    ]);

    const snapshot = assemblePosts([null, invalid, valid], carouselResults, {
      strategy,
      skeletonPosts: [skeleton],
      useSlotsPath: false,
    });

    expect(snapshot.posts).toHaveLength(1);
    expect(snapshot.posts[0]?.slideCopy).toEqual([
      { headline: "Slide 1", body: "Body 1", cta: "Swipe" },
    ]);
    expect(snapshot.posts[0]?.title).toBe("Tooling tip");
    expect(snapshot.posts[0]?.bucketName).toBe("Education");
    expect(snapshot.posts[0]?.topic).toBeUndefined();
  });

  it("derives title, id, schedule date, and periodStart from skeleton fields", () => {
    const sp: SkeletonPost = {
      ...skeleton,
      id: "",
      _slotDate: "2026-06-05",
      _topic: "Async standups",
      bucketName: 123 as unknown as string,
      angle: "Long angle that should not be used when title is absent",
    };
    const result = copyResult({
      skeleton: sp,
      copy: {
        headline: "Headline",
        body: "Body text here.",
        title: "",
      },
    });

    const snapshot = assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: true,
      periodStart: "2026-06",
    });

    const post = snapshot.posts[0]!;
    expect(post.id).toBe("LinkedIn-short_post-0");
    expect(post.title).toBe(sp.angle!.slice(0, 60));
    expect(post.summary).toBe(sp.angle);
    expect(post.topic).toBe("Async standups");
    expect(post.schedule.date).toBe("2026-06-05");
    expect(post.bucketName).toBeUndefined();
    expect(snapshot.periodStart).toBe("2026-06");
  });

  it("computes dates from startDate when slots path is unused", () => {
    const sp: SkeletonPost = {
      ...skeleton,
      schedule: { week: 1, orderInWeek: 0 },
    };
    const result = copyResult({ skeleton: sp });

    const snapshot = assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: true,
      startDate: "2026-06-02",
    });

    expect(snapshot.posts[0]?.schedule.date).toBeDefined();
  });

  it("derives title and summary fallbacks from template metadata", () => {
    const sp: SkeletonPost = {
      ...skeleton,
      angle: undefined,
      schedule: { week: 1, orderInWeek: 0, date: "2026-06-03" },
    };
    const result = copyResult({
      skeleton: sp,
      tpl: {
        ...tpl,
        description: "Template description",
        useCase: "Template use",
      },
      copy: {
        headline: "Headline",
        body: "Body text here.",
        title: "",
      },
    });

    const snapshot = assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: false,
    });

    expect(snapshot.posts[0]?.title).toBe("Tip post");
    expect(snapshot.posts[0]?.summary).toBe("Template description");
    expect(snapshot.posts[0]?.schedule.date).toBe("2026-06-03");
  });

  it("uses angle slice for title and useCase for summary fallbacks", () => {
    const sp: SkeletonPost = {
      ...skeleton,
      angle: undefined,
    };
    const result = copyResult({
      skeleton: sp,
      tpl: { ...tpl, description: "", useCase: "Use case fallback" },
      copy: {
        headline: "Headline",
        body: "Body text here.",
        title: "",
      },
    });

    const snapshot = assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: false,
    });

    expect(snapshot.posts[0]?.title).toBe("Tip post");
    expect(snapshot.posts[0]?.summary).toBe("Use case fallback");
  });

  it("uses angle slice for title when copy title is missing", () => {
    const sp: SkeletonPost = {
      ...skeleton,
      angle: "Angle used for title when copy title missing",
    };
    const result = copyResult({
      skeleton: sp,
      copy: {
        headline: "Headline",
        body: "Body text here.",
        title: "",
      },
    });

    const snapshot = assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: false,
    });

    expect(snapshot.posts[0]?.title).toBe(sp.angle!.slice(0, 60));
  });

  it("skips date computation when slots path is active with slot dates", () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const sp: SkeletonPost = { ...skeleton, _slotDate: "2026-06-09" };
    const result = copyResult({ skeleton: sp });

    assemblePosts([result], new Map(), {
      strategy,
      skeletonPosts: [sp],
      useSlotsPath: true,
      startDate: "2026-06-02",
    });

    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining("Assembled 1 posts")
    );
    logSpy.mockRestore();
  });
});
