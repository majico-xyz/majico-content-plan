/**
 * Date computation for content calendar posts.
 * Ensures consistent weekday rhythm per platform across all weeks.
 */

import type { PostSpec } from "./types.js";

/**
 * Default weekday slots for different posting frequencies.
 * Index 0 = Monday, 4 = Friday. Weekends are avoided.
 */
const WEEKDAY_PATTERNS: Record<number, number[]> = {
  1: [1], // Wednesday
  2: [0, 3], // Monday, Thursday
  3: [0, 2, 4], // Monday, Wednesday, Friday
  4: [0, 1, 3, 4], // Monday, Tuesday, Thursday, Friday
  5: [0, 1, 2, 3, 4], // Monday–Friday
};

/**
 * Parse a cadence string like "3x per week" or "2/week" into a number.
 * Falls back to 3 if unrecognised.
 */
export function parseCadencePerWeek(cadenceStr: string): number {
  const match = cadenceStr.match(/(\d+)/);
  if (match) return Math.min(5, Math.max(1, parseInt(match[1]!, 10)));
  return 3;
}

export interface CalendarSlot {
  date: string;
  platform: string;
  week: number;
  orderInWeek: number;
}

/**
 * Compute all posting slots for one month from start date and cadence.
 * Used to drive how many posts we need and which dates they go on, so the
 * calendar aligns with cadence (e.g. 4 LinkedIn + 3 X per week for 4 weeks).
 *
 * @param startDate - ISO date (YYYY-MM-DD); will be normalized to week 1 Monday
 * @param cadence - Posting frequency per platform
 * @param weeks - Number of weeks to plan (default 4)
 * @returns Slots in order: LinkedIn slots first per week, then X, then next week
 */
export function computeSlotsForMonth(
  startDate: string,
  cadence: { linkedin: string; x: string },
  weeks = 4
): CalendarSlot[] {
  const base = new Date(startDate);
  if (Number.isNaN(base.getTime())) return [];

  const dayOfWeek = base.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekOneMonday = new Date(base);
  weekOneMonday.setDate(weekOneMonday.getDate() + mondayOffset);

  const linkedinPerWeek = parseCadencePerWeek(cadence.linkedin);
  const xPerWeek = parseCadencePerWeek(cadence.x);

  const slots: CalendarSlot[] = [];
  const linkedinPattern =
    WEEKDAY_PATTERNS[linkedinPerWeek] ?? WEEKDAY_PATTERNS[3]!;
  const xPattern = WEEKDAY_PATTERNS[xPerWeek] ?? WEEKDAY_PATTERNS[3]!;

  for (let w = 0; w < weeks; w++) {
    const weekMonday = new Date(weekOneMonday);
    weekMonday.setDate(weekMonday.getDate() + w * 7);
    for (let o = 0; o < linkedinPerWeek; o++) {
      const d = new Date(weekMonday);
      d.setDate(d.getDate() + linkedinPattern[o]!);
      slots.push({
        date: d.toISOString().slice(0, 10),
        platform: "LinkedIn",
        week: w + 1,
        orderInWeek: o,
      });
    }
    for (let o = 0; o < xPerWeek; o++) {
      const d = new Date(weekMonday);
      d.setDate(d.getDate() + xPattern[o]!);
      slots.push({
        date: d.toISOString().slice(0, 10),
        platform: "X",
        week: w + 1,
        orderInWeek: o,
      });
    }
  }
  return slots;
}

export interface SlotWithTopic extends CalendarSlot {
  topic: string;
}

/**
 * Assign research topics to slots so the same topic is not repeated in the same week.
 * Uses round-robin across weeks; within a week cycles through topics without repeating.
 *
 * @param slots - Output of computeSlotsForMonth
 * @param topics - List of topic strings (from topic research)
 * @returns Slots with a topic assigned to each
 */
export function assignTopicsToSlots(
  slots: CalendarSlot[],
  topics: string[]
): SlotWithTopic[] {
  if (topics.length === 0) {
    return slots.map((s) => ({ ...s, topic: "General content" }));
  }
  const byWeek = new Map<number, CalendarSlot[]>();
  for (const s of slots) {
    const list = byWeek.get(s.week) ?? [];
    list.push(s);
    byWeek.set(s.week, list);
  }
  const result: SlotWithTopic[] = [];
  let topicIndex = 0;
  for (const week of [...byWeek.keys()].sort((a, b) => a - b)) {
    const weekSlots = byWeek.get(week) ?? [];
    const used = new Set<number>();
    for (const slot of weekSlots) {
      // Pick next topic that wasn't used this week; if all used, allow repeat
      let idx = topicIndex % topics.length;
      if (used.size < topics.length) {
        while (used.has(idx)) {
          idx = (idx + 1) % topics.length;
        }
        used.add(idx);
      }
      topicIndex = (topicIndex + 1) % topics.length;
      result.push({ ...slot, topic: topics[idx]! });
    }
  }
  return result;
}

/**
 * Compute concrete ISO dates for all posts based on start date and cadence.
 * Each platform gets a fixed weekday pattern (e.g. Mon/Wed/Fri for 3x/week)
 * that repeats identically every week, regardless of how many posts the LLM
 * assigned to each week.
 *
 * @param posts - Posts with schedule.week (1-based) and optional schedule.orderInWeek
 * @param startDate - ISO date string (YYYY-MM-DD) for week 1 Monday
 * @param cadence - Posting frequency from content strategy
 * @returns Posts with schedule.date populated
 */
export function computePostDates(
  posts: PostSpec[],
  startDate: string,
  cadence: { linkedin: string; x: string }
): PostSpec[] {
  const base = new Date(startDate);
  if (Number.isNaN(base.getTime())) return posts;

  const dayOfWeek = base.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekOneMonday = new Date(base);
  weekOneMonday.setDate(weekOneMonday.getDate() + mondayOffset);

  const linkedinPerWeek = parseCadencePerWeek(cadence.linkedin);
  const xPerWeek = parseCadencePerWeek(cadence.x);

  const platformPattern = (platform: string): number[] => {
    const key = platform.toLowerCase();
    const perWeek = key === "linkedin" ? linkedinPerWeek : xPerWeek;
    return WEEKDAY_PATTERNS[perWeek] ?? WEEKDAY_PATTERNS[3]!;
  };

  return posts.map((post) => {
    const week = post.schedule?.week ?? 1;
    const order = (post.schedule as { orderInWeek?: number }).orderInWeek ?? 0;
    const pattern = platformPattern(post.platform);
    const dayOffset = pattern[order % pattern.length]!;

    const weekMonday = new Date(weekOneMonday);
    weekMonday.setDate(weekMonday.getDate() + (week - 1) * 7);
    const postDate = new Date(weekMonday);
    postDate.setDate(postDate.getDate() + dayOffset);

    return {
      ...post,
      schedule: {
        ...post.schedule,
        date: postDate.toISOString().slice(0, 10),
      },
    };
  });
}
