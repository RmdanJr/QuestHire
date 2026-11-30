import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BOSS_HP, bossMaxHp } from "./boss";
import { buyBossCandle, canBuyBossCandle, CANDLE_PRICE, earnOil, MAX_BOSS_CANDLES, oilForSolve, oilSource, rewardSolve } from "./oil";

type Purse = { oil: number; oilPaid: string[]; bossCandles: number };
const empty: Purse = { oil: 0, oilPaid: [], bossCandles: 0 };

const actionArb = fc.oneof(
  fc.record({ kind: fc.constant("earn" as const), source: fc.constantFrom("solve:a", "solve:b", "exorcise:q1", "exorcise:q2"), amount: fc.integer({ min: -2, max: 5 }) }),
  fc.record({ kind: fc.constant("buy" as const) }),
);

describe("lantern oil", () => {
  it("never goes negative, caps the candles, pays each source once and conserves what was earned", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 40 }), (actions) => {
        let purse = empty;
        const firstPayout = new Map<string, number>();
        for (const action of actions) {
          if (action.kind === "earn") {
            if (action.amount > 0 && !firstPayout.has(action.source)) firstPayout.set(action.source, action.amount);
            purse = earnOil(purse, action.source, action.amount);
          } else {
            purse = buyBossCandle(purse);
          }
          expect(purse.oil).toBeGreaterThanOrEqual(0);
          expect(purse.bossCandles).toBeGreaterThanOrEqual(0);
          expect(purse.bossCandles).toBeLessThanOrEqual(MAX_BOSS_CANDLES);
          expect(new Set(purse.oilPaid).size).toBe(purse.oilPaid.length);
        }
        const earned = [...firstPayout.values()].reduce((a, b) => a + b, 0);
        expect(purse.oil + purse.bossCandles * CANDLE_PRICE).toBe(earned);
        expect([...purse.oilPaid].sort()).toEqual([...firstPayout.keys()].sort());
      }),
    );
  });

  it("pays a reward source only the first time", () => {
    fc.assert(
      fc.property(fc.string(), fc.integer({ min: 1, max: 9 }), fc.integer({ min: 1, max: 9 }), (source, a, b) => {
        const once = earnOil(empty, source, a);
        expect(once.oil).toBe(a);
        expect(earnOil(once, source, b)).toBe(once);
      }),
    );
  });

  it("buys a candle only with enough oil and below the cap", () => {
    expect(canBuyBossCandle({ ...empty, oil: CANDLE_PRICE - 1 })).toBe(false);
    const poor = { ...empty, oil: CANDLE_PRICE - 1 };
    expect(buyBossCandle(poor)).toBe(poor);
    const full = { ...empty, oil: 99, bossCandles: MAX_BOSS_CANDLES };
    expect(buyBossCandle(full)).toBe(full);
    expect(buyBossCandle({ ...empty, oil: 7 })).toEqual({ ...empty, oil: 7 - CANDLE_PRICE, bossCandles: 1 });
  });

  it("pays 1, 2 or 3 oil for a first solve by difficulty, and nothing for bad amounts", () => {
    expect([1, 2, 3].map((l) => oilForSolve(l as 1 | 2 | 3))).toEqual([1, 2, 3]);
    const solved = rewardSolve(empty, "two-sum", 2);
    expect(solved).toMatchObject({ oil: 2, oilPaid: [oilSource.solve("two-sum")] });
    expect(rewardSolve(solved, "two-sum", 3)).toBe(solved);
    expect(earnOil(empty, "x", Number.NaN)).toBe(empty);
    expect(earnOil(empty, "x", 0)).toBe(empty);
    expect(earnOil(empty, "x", 2.7).oil).toBe(2);
    expect(oilSource.exorcism("bs-1")).toBe("exorcise:bs-1");
  });

  it("adds the bought candles to the boss fight, within the cap", () => {
    fc.assert(
      fc.property(fc.integer({ min: -5, max: 10 }), (candles) => {
        const hp = bossMaxHp(candles);
        expect(hp).toBe(BOSS_HP + Math.min(MAX_BOSS_CANDLES, Math.max(0, candles)));
      }),
    );
    expect(bossMaxHp(Number.NaN)).toBe(BOSS_HP);
  });
});
