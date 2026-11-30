import { MAX_BOSS_CANDLES } from "./oil";
import type { Question } from "./types";

export const BOSS_LENGTH = 8;
export const BOSS_HP = 4;

/** Candles at the start of the boss fight: the base ones plus the extra ones bought with lantern oil. */
export function bossMaxHp(bossCandles: number): number {
  const extra = Number.isFinite(bossCandles) ? Math.floor(bossCandles) : 0;
  return BOSS_HP + Math.min(MAX_BOSS_CANDLES, Math.max(0, extra));
}

export type BossPool = {
  topicId: string;
  weight: number;
  questions: readonly Question[];
  /** Questions already shown in this room. The boss asks fresh ones first. */
  seen?: readonly string[];
};

/**
 * Pick the final-boss questions. Heavier topics get more questions (round robin by weight),
 * and a higher readiness pulls in harder questions first. Never repeats a question.
 */
export function composeBoss(
  pools: readonly BossPool[],
  readiness: number,
  length: number = BOSS_LENGTH,
): { topicId: string; question: Question }[] {
  const hardFirst = readiness >= 50;
  const queues = pools
    .filter((p) => p.questions.length > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((p) => ({
      topicId: p.topicId,
      weight: p.weight,
      left: [...p.questions].sort((a, b) =>
        Number(p.seen?.includes(a.id) ?? false) - Number(p.seen?.includes(b.id) ?? false) ||
        (hardFirst ? b.level - a.level : a.level - b.level),
      ),
      taken: 0,
    }));
  const picked: { topicId: string; question: Question }[] = [];
  while (picked.length < length) {
    const open = queues.filter((q) => q.left.length > 0);
    if (open.length === 0) break;
    // Next pick goes to the topic with the lowest taken/weight share.
    open.sort((a, b) => a.taken / a.weight - b.taken / b.weight);
    const q = open[0];
    const question = q.left.shift();
    if (!question) break;
    q.taken += 1;
    picked.push({ topicId: q.topicId, question });
  }
  return picked;
}
