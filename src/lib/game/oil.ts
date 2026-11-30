import type { Campaign, Level } from "./types";

/** Lantern oil for one extra boss candle. */
export const CANDLE_PRICE = 3;
/** Extra candles a player can carry into one boss fight. */
export const MAX_BOSS_CANDLES = 3;
/** Lantern oil for beating a haunted question in the review chamber. */
export const OIL_PER_EXORCISM = 1;

type Purse = Pick<Campaign, "oil" | "oilPaid" | "bossCandles">;

/** Reward source ids. Each source pays once per campaign. */
export const oilSource = {
  solve: (problemId: string) => `solve:${problemId}`,
  exorcism: (questionId: string) => `exorcise:${questionId}`,
} as const;

/** Lantern oil for solving a problem: 1 easy, 2 medium, 3 hard. */
export function oilForSolve(level: Level): number {
  return level;
}

/** Pay oil for a reward source. A source that already paid pays nothing again, so replays cannot farm oil. */
export function earnOil<T extends Purse>(purse: T, source: string, amount: number): T {
  const oil = Number.isFinite(amount) ? Math.floor(amount) : 0;
  if (oil <= 0 || purse.oilPaid.includes(source)) return purse;
  return { ...purse, oil: purse.oil + oil, oilPaid: [...purse.oilPaid, source] };
}

/** Oil for the first solve of a problem. Solving it again pays nothing. */
export function rewardSolve<T extends Purse>(purse: T, problemId: string, level: Level): T {
  return earnOil(purse, oilSource.solve(problemId), oilForSolve(level));
}

export function canBuyBossCandle(purse: Purse): boolean {
  return purse.oil >= CANDLE_PRICE && purse.bossCandles < MAX_BOSS_CANDLES;
}

/** Trade oil for one extra candle in the next boss fight. Changes nothing when it is not affordable or the player carries the most. */
export function buyBossCandle<T extends Purse>(purse: T): T {
  if (!canBuyBossCandle(purse)) return purse;
  return { ...purse, oil: purse.oil - CANDLE_PRICE, bossCandles: purse.bossCandles + 1 };
}
