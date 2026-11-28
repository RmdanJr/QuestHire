import { daysBetween } from "./dates";
import type { Level, Streak } from "./types";

export function xpForAnswer(level: Level, correct: boolean, combo: number): number {
  if (!correct) return 0;
  return level * 10 + Math.min(Math.max(0, combo), 5) * 2;
}

/** Player level from total XP. Level 1 at 0 XP, rising with the square root. */
export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

export function xpForLevel(level: number): number {
  return 50 * (Math.max(1, level) - 1) ** 2;
}

/** Streak after practising on `today`. Same day keeps it, the next day extends it, a gap resets it to 1. */
export function updateStreak(streak: Streak, today: string): Streak {
  if (streak.last === null) return { count: 1, last: today };
  const gap = daysBetween(streak.last, today);
  if (gap <= 0) return streak;
  if (gap === 1) return { count: streak.count + 1, last: today };
  return { count: 1, last: today };
}
