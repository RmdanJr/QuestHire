import type { Level, Question } from "./types";

export const SCOUT_LENGTH = 5;
export const START_LEVEL: Level = 2;

export function nextLevel(level: Level, correct: boolean): Level {
  const next = level + (correct ? 1 : -1);
  return Math.min(3, Math.max(1, next)) as Level;
}

export type ScoutState = {
  level: Level;
  asked: string[];
  answers: { questionId: string; level: Level; correct: boolean }[];
};

export function startScout(): ScoutState {
  return { level: START_LEVEL, asked: [], answers: [] };
}

export function isScoutDone(state: ScoutState, pool: readonly Question[]): boolean {
  return state.answers.length >= Math.min(SCOUT_LENGTH, pool.length);
}

/** Next unseen question at the current level, else the closest level that still has one. */
export function pickScoutQuestion(
  state: ScoutState,
  pool: readonly Question[],
): Question | null {
  const unseen = pool.filter((q) => !state.asked.includes(q.id));
  if (unseen.length === 0) return null;
  const sorted = [...unseen].sort(
    (a, b) => Math.abs(a.level - state.level) - Math.abs(b.level - state.level),
  );
  return sorted[0];
}

export function answerScout(state: ScoutState, question: Question, correct: boolean): ScoutState {
  return {
    level: nextLevel(state.level, correct),
    asked: [...state.asked, question.id],
    answers: [...state.answers, { questionId: question.id, level: question.level, correct }],
  };
}

export type ScoutResult = {
  level: Level;
  perfect: boolean;
  gaps: Level[];
  /** Starting mastery from placement, 0..100. */
  mastery: number;
  /** Ids of the questions answered wrong, for the review chamber. */
  missed: string[];
  /** Ids of every question asked, so the battle and check can avoid them. */
  asked: string[];
};

export function scoutResult(state: ScoutState): ScoutResult {
  const total = state.answers.length;
  const right = state.answers.filter((a) => a.correct).length;
  const gaps = [
    ...new Set(state.answers.filter((a) => !a.correct).map((a) => a.level)),
  ].sort((a, b) => a - b) as Level[];
  const ratio = total === 0 ? 0 : right / total;
  const mastery = Math.round(Math.min(100, 40 * ratio + 10 * (state.level - 1)));
  const missed = state.answers.filter((a) => !a.correct).map((a) => a.questionId);
  return { level: state.level, perfect: total > 0 && right === total, gaps, mastery, missed, asked: [...state.asked] };
}
