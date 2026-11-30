import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  DAILY_MINUTE_OPTIONS, DEFAULT_MINUTES_PER_DAY, dailyMinutes, planOrder, planTopics, practiceDays, rankTopics, topicMinutes,
  type PlannableTopic,
} from "./scheduler";
import type { PlanDay } from "./types";

/** Weights often tie, so the tie-break on content order gets exercised. Up to 60 topics: the planner must scale. */
const topicsArb = fc
  .array(
    fc.record({
      weight: fc.oneof(fc.integer({ min: 1, max: 4 }), fc.double({ min: 0.2, max: 6, noNaN: true })),
      minutes: fc.integer({ min: 1, max: 120 }),
    }),
    { maxLength: 60 },
  )
  .map((rows) => rows.map((row, i): PlannableTopic => ({ id: `t${i}`, ...row })));
const daysArb = fc.integer({ min: 1, max: 60 });
const dailyArb = fc.oneof(fc.constantFrom(...DAILY_MINUTE_OPTIONS), fc.integer({ min: 1, max: 240 }));

const minutesOf = (topics: readonly PlannableTopic[]) => new Map(topics.map((t) => [t.id, t.minutes]));
const sum = (ids: readonly string[], minutes: Map<string, number>) => ids.reduce((total, id) => total + (minutes.get(id) ?? 0), 0);

/** A player who practises `daily` minutes a day, in plan order, never starting a topic before its day. */
function finishMinute(plan: readonly PlanDay[], minutes: Map<string, number>, daily: number): number {
  let clock = 0;
  for (const day of plan) {
    for (const id of day.topicIds) clock = Math.max(clock, (day.day - 1) * daily) + (minutes.get(id) ?? 0);
  }
  return clock;
}

/** Length of the longest run of top-ranked topics that are all planned. */
function plannedPrefix(topics: readonly PlannableTopic[], plan: readonly PlanDay[]): number {
  const planned = new Set(planOrder(plan));
  const ranked = rankTopics(topics);
  const firstLeftOut = ranked.findIndex((t) => !planned.has(t.id));
  return firstLeftOut === -1 ? ranked.length : firstLeftOut;
}

describe("planTopics", () => {
  it("puts every topic either in the plan or outside it, and plans each one once", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const order = planOrder(planTopics(topics, days, daily));
        expect(new Set(order).size).toBe(order.length);
        const ids = new Set(topics.map((t) => t.id));
        expect(order.every((id) => ids.has(id))).toBe(true);
        const available = topics.filter((t) => !order.includes(t.id));
        expect(order.length + available.length).toBe(topics.length);
      }),
    );
  });

  it("fits the planned minutes into the days left times the daily time", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const order = planOrder(planTopics(topics, days, daily));
        const budget = days * daily;
        const used = sum(order, minutesOf(topics));
        if (used > budget) {
          // Only when nothing fits: the shortest topic alone, the first in rank on a tie.
          const shortest = Math.min(...topics.map((t) => t.minutes));
          expect(shortest).toBeGreaterThan(budget);
          expect(order).toEqual([rankTopics(topics).find((t) => t.minutes === shortest)!.id]);
        }
      }),
    );
  });

  it("never asks for more than the daily time on any day", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const plan = planTopics(topics, days, daily);
        const minutes = minutesOf(topics);
        fc.pre(sum(planOrder(plan), minutes) <= days * daily);
        expect(finishMinute(plan, minutes, daily)).toBeLessThanOrEqual(days * daily);
      }),
    );
  });

  it("plays higher-weight topics first and keeps the content order on ties", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const order = planOrder(planTopics(topics, days, daily));
        const byId = new Map(topics.map((t, index) => [t.id, { ...t, index }]));
        for (let i = 1; i < order.length; i++) {
          const before = byId.get(order[i - 1])!;
          const after = byId.get(order[i])!;
          expect(before.weight).toBeGreaterThanOrEqual(after.weight);
          if (before.weight === after.weight) expect(before.index).toBeLessThan(after.index);
        }
      }),
    );
  });

  it("leaves a topic out only when it no longer fits after the more important planned ones", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const planned = new Set(planOrder(planTopics(topics, days, daily)));
        let used = 0;
        for (const topic of rankTopics(topics)) {
          if (planned.has(topic.id)) used += topic.minutes;
          else expect(used + topic.minutes).toBeGreaterThan(days * daily);
        }
      }),
    );
  });

  it("keeps days inside 1..days, ascending, and only lists days with topics", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, (topics, days, daily) => {
        const plan = planTopics(topics, days, daily);
        plan.forEach((day, i) => {
          expect(day.day).toBeGreaterThanOrEqual(1);
          expect(day.day).toBeLessThanOrEqual(days);
          expect(day.topicIds.length).toBeGreaterThan(0);
          if (i > 0) expect(day.day).toBeGreaterThan(plan[i - 1].day);
        });
        expect(plan.length > 0).toBe(topics.length > 0);
      }),
    );
  });

  it("never drops a top-ranked topic when the player has more time", () => {
    fc.assert(
      fc.property(topicsArb, daysArb, dailyArb, dailyArb, (topics, days, a, b) => {
        const [less, more] = a <= b ? [a, b] : [b, a];
        expect(plannedPrefix(topics, planTopics(topics, days, more))).toBeGreaterThanOrEqual(
          plannedPrefix(topics, planTopics(topics, days, less)),
        );
      }),
    );
  });

  it("spreads short plans over the days like the first scheduler did", () => {
    const topics = ["a", "b", "c"].map((id) => ({ id, weight: 1, minutes: 15 }));
    expect(planTopics(topics, 6, 30)).toEqual([
      { day: 1, topicIds: ["a"] },
      { day: 3, topicIds: ["b"] },
      { day: 5, topicIds: ["c"] },
    ]);
  });

  it("fills a tight budget with smaller topics and plans the shortest topic alone when nothing fits", () => {
    const topics = [
      { id: "design", weight: 5, minutes: 40 },
      { id: "quiz-a", weight: 3, minutes: 15 },
      { id: "quiz-b", weight: 2, minutes: 15 },
    ];
    expect(planOrder(planTopics(topics, 1, 30))).toEqual(["quiz-a", "quiz-b"]);
    expect(planOrder(planTopics(topics, 1, 15))).toEqual(["quiz-a"]);
    expect(planTopics([{ id: "huge", weight: 1, minutes: 500 }], 1, 15)).toEqual([{ day: 1, topicIds: ["huge"] }]);
    expect(planTopics([], 5, 30)).toEqual([]);
  });

  it("handles hundreds of topics and bad inputs", () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ id: `t${i}`, weight: (i % 7) + 1, minutes: 10 + (i % 5) * 10 }));
    const order = planOrder(planTopics(many, 14, 60));
    expect(sum(order, minutesOf(many))).toBeLessThanOrEqual(14 * 60);
    expect(order.length).toBeGreaterThan(20);
    // Invalid days and minutes fall back to one day and the default daily time; invalid topic minutes to 20.
    const odd = [{ id: "x", weight: 1, minutes: Number.NaN }, { id: "y", weight: 1, minutes: 15 }];
    expect(planTopics(odd, Number.NaN, Number.NaN)).toEqual([{ day: 1, topicIds: ["x"] }]);
    expect(planOrder(planTopics(odd, 0, -5))).toEqual(["x"]);
  });
});

describe("planner inputs", () => {
  it("estimates topic minutes from the topic, else from its kind", () => {
    expect(topicMinutes({ kind: "quiz" })).toBe(15);
    expect(topicMinutes({ kind: "code" })).toBe(30);
    expect(topicMinutes({ kind: "design" })).toBe(40);
    expect(topicMinutes({ kind: "written" as "quiz" })).toBe(20);
    expect(topicMinutes({ kind: "quiz", minutes: 25.4 })).toBe(25);
    expect(topicMinutes({ kind: "code", minutes: 0 })).toBe(30);
    expect(topicMinutes({ kind: "code", minutes: Number.POSITIVE_INFINITY })).toBe(30);
  });

  it("reads the daily time and the practice days safely", () => {
    expect(dailyMinutes(undefined)).toBe(DEFAULT_MINUTES_PER_DAY);
    expect(dailyMinutes(Number.NaN)).toBe(DEFAULT_MINUTES_PER_DAY);
    expect(dailyMinutes(0.5)).toBe(DEFAULT_MINUTES_PER_DAY);
    expect(dailyMinutes(45.9)).toBe(45);
    expect(dailyMinutes(10_000)).toBe(1440);
    expect(practiceDays("2026-11-28", "2026-12-04")).toBe(6);
    expect(practiceDays("2026-11-28", "2026-11-28")).toBe(1);
    expect(practiceDays("2026-11-28", "2026-11-01")).toBe(1);
    expect(practiceDays("2026-11-28", "not a date")).toBe(1);
  });

  it("ranks by weight, then content order", () => {
    const ranked = rankTopics([{ id: "a", weight: 1 }, { id: "b", weight: 3 }, { id: "c", weight: 1 }, { id: "d", weight: 3 }]);
    expect(ranked.map((t) => t.id)).toEqual(["b", "d", "a", "c"]);
  });
});
