import { describe, it, expect } from "vitest";
import {
  parseCadencePerWeek,
  computeSlotsForMonth,
  assignTopicsToSlots,
} from "./schedule.js";

describe("parseCadencePerWeek", () => {
  it("parses numeric cadence strings", () => {
    expect(parseCadencePerWeek("3x per week")).toBe(3);
    expect(parseCadencePerWeek("2/week")).toBe(2);
    expect(parseCadencePerWeek("4")).toBe(4);
  });
  it("clamps to 1–5", () => {
    expect(parseCadencePerWeek("0")).toBe(1);
    expect(parseCadencePerWeek("10")).toBe(5);
  });
  it("returns 3 for unrecognised", () => {
    expect(parseCadencePerWeek("")).toBe(3);
  });
});

describe("computeSlotsForMonth", () => {
  it("returns empty for invalid date", () => {
    expect(
      computeSlotsForMonth("not-a-date", { linkedin: "2", x: "1" })
    ).toEqual([]);
  });
  it("returns correct count for 2 LinkedIn + 1 X per week for 4 weeks", () => {
    // 2025-04-07 is Monday
    const slots = computeSlotsForMonth("2025-04-07", {
      linkedin: "2/week",
      x: "1/week",
    });
    expect(slots.length).toBe(4 * (2 + 1)); // 12 slots
    const linkedin = slots.filter((s) => s.platform === "LinkedIn");
    const x = slots.filter((s) => s.platform === "X");
    expect(linkedin.length).toBe(8);
    expect(x.length).toBe(4);
    expect(slots.every((s) => s.date.match(/^\d{4}-\d{2}-\d{2}$/))).toBe(true);
  });
  it("returns slots with week and orderInWeek", () => {
    const slots = computeSlotsForMonth("2025-04-07", {
      linkedin: "1/week",
      x: "1/week",
    });
    expect(slots.length).toBe(8); // 4 weeks * 2
    expect(slots.map((s) => s.week)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("assignTopicsToSlots", () => {
  it("assigns topics round-robin when enough topics", () => {
    const slots = [
      { date: "2025-04-07", platform: "LinkedIn", week: 1, orderInWeek: 0 },
      { date: "2025-04-08", platform: "LinkedIn", week: 1, orderInWeek: 1 },
      { date: "2025-04-14", platform: "LinkedIn", week: 2, orderInWeek: 0 },
    ];
    const topics = ["Topic A", "Topic B", "Topic C"];
    const result = assignTopicsToSlots(slots, topics);
    expect(result.length).toBe(3);
    expect(result.map((r) => r.topic)).toEqual([
      "Topic A",
      "Topic B",
      "Topic C",
    ]);
  });
  it("does not repeat same topic in same week when possible", () => {
    const slots = [
      { date: "2025-04-07", platform: "L", week: 1, orderInWeek: 0 },
      { date: "2025-04-08", platform: "L", week: 1, orderInWeek: 1 },
      { date: "2025-04-09", platform: "L", week: 1, orderInWeek: 2 },
    ];
    const topics = ["A", "B", "C"];
    const result = assignTopicsToSlots(slots, topics);
    const week1Topics = result.map((r) => r.topic);
    expect(new Set(week1Topics).size).toBe(3);
  });
  it("uses 'General content' when topics array is empty", () => {
    const slots = [
      { date: "2025-04-07", platform: "L", week: 1, orderInWeek: 0 },
    ];
    const result = assignTopicsToSlots(slots, []);
    expect(result[0]!.topic).toBe("General content");
  });
});
