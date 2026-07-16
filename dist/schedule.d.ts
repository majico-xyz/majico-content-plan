/**
 * Date computation for content calendar posts.
 * Ensures consistent weekday rhythm per platform across all weeks.
 */
import type { PostSpec } from "./types.js";
/**
 * Parse a cadence string like "3x per week" or "2/week" into a number.
 * Falls back to 3 if unrecognised.
 */
export declare function parseCadencePerWeek(cadenceStr: string): number;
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
export declare function computeSlotsForMonth(startDate: string, cadence: {
    linkedin: string;
    x: string;
}, weeks?: number): CalendarSlot[];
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
export declare function assignTopicsToSlots(slots: CalendarSlot[], topics: string[]): SlotWithTopic[];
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
export declare function computePostDates(posts: PostSpec[], startDate: string, cadence: {
    linkedin: string;
    x: string;
}): PostSpec[];
