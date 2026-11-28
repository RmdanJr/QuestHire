import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planOrder, schedule } from "./scheduler";

const topicsArb = fc
  .array(fc.double({ min: 0.2, max: 6, noNaN: true }), { minLength: 1, maxLength: 12 })
  .map((ws) => ws.map((weight, i) => ({ id: `t${i}`, weight })));

describe("schedule", () => {
  it("schedules every topic exactly once", () => {
    fc.assert(
      fc.property(topicsArb, fc.integer({ min: 0, max: 60 }), (topics, days) => {
        const order = planOrder(schedule(topics, days));
        expect([...order].sort()).toEqual(topics.map((t) => t.id).sort());
      }),
    );
  });

  it("keeps every day inside 1..daysLeft and in ascending order", () => {
    fc.assert(
      fc.property(topicsArb, fc.integer({ min: 1, max: 60 }), (topics, days) => {
        const plan = schedule(topics, days);
        const nums = plan.map((p) => p.day);
        expect(nums).toEqual([...nums].sort((a, b) => a - b));
        for (const d of nums) {
          expect(d).toBeGreaterThanOrEqual(1);
          expect(d).toBeLessThanOrEqual(days);
        }
      }),
    );
  });

  it("puts heavier topics no later than lighter ones", () => {
    fc.assert(
      fc.property(topicsArb, fc.integer({ min: 1, max: 30 }), (topics, days) => {
        const plan = schedule(topics, days);
        const dayOf = new Map(plan.flatMap((p) => p.topicIds.map((id) => [id, p.day] as const)));
        for (const a of topics) {
          for (const b of topics) {
            if (a.weight > b.weight) {
              expect(dayOf.get(a.id)!).toBeLessThanOrEqual(dayOf.get(b.id)!);
            }
          }
        }
      }),
    );
  });

  it("puts everything on day 1 when there is one day left", () => {
    const plan = schedule([{ id: "a", weight: 1 }, { id: "b", weight: 2 }], 1);
    expect(plan).toEqual([{ day: 1, topicIds: ["b", "a"] }]);
  });
});
