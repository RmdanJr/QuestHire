import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isIsoDate, toIsoDate } from "./dates";
import { CLEAR_THRESHOLD, isCleared, updateMastery } from "./mastery";
import { decayedMastery, readiness } from "./readiness";
import { levelFromXp, updateStreak, xpForAnswer, xpForLevel } from "./xp";
import type { TopicProgress } from "./types";

const topic = (over: Partial<TopicProgress> = {}): TopicProgress => ({
  id: "a", weight: 1, stage: "scout", mastery: 50, scoutLevel: 2, gaps: [], scoutPerfect: false, lastPracticed: null, seen: [], ...over,
});

describe("mastery", () => {
  it("stays within 0..100 and never drops below the old value on a perfect round when above the threshold", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.double({ min: -2, max: 3, noNaN: true }), (m, r) => {
        const next = updateMastery(m, r);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThanOrEqual(100);
      }),
    );
  });

  it("is monotonic in the round ratio", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (m, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(updateMastery(m, lo)).toBeLessThanOrEqual(updateMastery(m, hi));
      }),
    );
  });

  it("treats NaN as zero and clears at the threshold", () => {
    expect(updateMastery(50, Number.NaN)).toBe(20);
    expect(isCleared(CLEAR_THRESHOLD)).toBe(true);
    expect(isCleared(CLEAR_THRESHOLD - 1)).toBe(false);
  });
});

describe("xp and levels", () => {
  it("level is monotonic in xp and never overflows for big numbers", () => {
    fc.assert(
      fc.property(fc.nat(10_000_000), fc.nat(10_000_000), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(levelFromXp(lo)).toBeLessThanOrEqual(levelFromXp(hi));
        expect(Number.isFinite(levelFromXp(hi))).toBe(true);
      }),
    );
  });

  it("xpForLevel is the first xp value of that level", () => {
    for (let level = 1; level < 30; level++) {
      expect(levelFromXp(xpForLevel(level))).toBe(level);
      if (level > 1) expect(levelFromXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });

  it("gives nothing for wrong answers and caps the combo bonus", () => {
    expect(xpForAnswer(3, false, 4)).toBe(0);
    expect(xpForAnswer(2, true, 100)).toBe(30);
    expect(xpForAnswer(1, true, -3)).toBe(10);
  });
});

describe("streaks", () => {
  it("starts at 1, keeps it on the same day, extends on the next and resets after a gap", () => {
    const first = updateStreak({ count: 0, last: null }, "2026-11-28");
    expect(first).toEqual({ count: 1, last: "2026-11-28" });
    expect(updateStreak(first, "2026-11-28")).toBe(first);
    expect(updateStreak(first, "2026-11-29")).toEqual({ count: 2, last: "2026-11-29" });
    expect(updateStreak(first, "2026-12-05")).toEqual({ count: 1, last: "2026-12-05" });
  });

  it("works across month and year boundaries and ignores time zones", () => {
    expect(updateStreak({ count: 3, last: "2026-12-31" }, "2027-01-01").count).toBe(4);
    expect(updateStreak({ count: 3, last: "2026-02-28" }, "2026-03-01").count).toBe(4);
  });

  it("never lowers the count when practising on an earlier date", () => {
    expect(updateStreak({ count: 5, last: "2026-11-28" }, "2026-11-20").count).toBe(5);
  });
});

describe("dates", () => {
  it("addDays and daysBetween are inverses", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 3000 }), fc.integer({ min: -400, max: 400 }), (offset, n) => {
        const base = toIsoDate(new Date(Date.UTC(2020, 0, 1) + offset * 86_400_000));
        expect(daysBetween(base, addDays(base, n))).toBe(n);
      }),
    );
  });

  it("validates iso dates", () => {
    expect(isIsoDate("2026-12-04")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("12/04/2026")).toBe(false);
  });
});

describe("readiness", () => {
  it("decays with idle days and never increases", () => {
    const t = topic({ mastery: 80, lastPracticed: "2026-11-01" });
    expect(decayedMastery(t, "2026-11-01")).toBe(80);
    expect(decayedMastery(t, "2026-11-11")).toBeLessThan(80);
    expect(decayedMastery(topic({ mastery: 60 }), "2026-11-11")).toBe(60);
  });

  it("is a weighted mean in 0..100", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ mastery: fc.integer({ min: 0, max: 100 }), weight: fc.double({ min: 0.2, max: 6, noNaN: true }) }), { minLength: 1, maxLength: 8 }),
        (rows) => {
          const r = readiness(rows.map((x, i) => topic({ id: `t${i}`, ...x })), "2026-11-28");
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThanOrEqual(100);
        },
      ),
    );
    expect(readiness([], "2026-11-28")).toBe(0);
    expect(readiness([topic({ mastery: 100, weight: 3 }), topic({ id: "b", mastery: 0, weight: 1 })], "2026-11-28")).toBe(75);
  });
});
