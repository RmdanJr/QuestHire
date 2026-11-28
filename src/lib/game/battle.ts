import type { Question } from "./types";
import { xpForAnswer } from "./xp";

export type BattleStatus = "fighting" | "won" | "lost";

export type BattleState = {
  questions: readonly Question[];
  index: number;
  hp: number;
  maxHp: number;
  combo: number;
  xp: number;
  correct: number;
  missed: string[];
  /** Per-question record, used for reports. */
  log: { questionId: string; correct: boolean }[];
  status: BattleStatus;
};

export function startBattle(questions: readonly Question[], maxHp: number): BattleState {
  return {
    questions,
    index: 0,
    hp: maxHp,
    maxHp,
    combo: 0,
    xp: 0,
    correct: 0,
    missed: [],
    log: [],
    status: questions.length === 0 ? "won" : "fighting",
  };
}

export function currentQuestion(state: BattleState): Question | null {
  return state.status === "fighting" ? (state.questions[state.index] ?? null) : null;
}

/** Apply one answer. Wrong answers snuff a candle; at 0 candles the fight is lost. */
export function answer(state: BattleState, choice: number): BattleState {
  const q = currentQuestion(state);
  if (!q) return state;
  const isRight = choice === q.answer;
  const hp = isRight ? state.hp : Math.max(0, state.hp - 1);
  const index = state.index + 1;
  let status: BattleStatus = "fighting";
  if (hp === 0) status = "lost";
  else if (index >= state.questions.length) status = "won";
  return {
    ...state,
    index,
    hp,
    combo: isRight ? state.combo + 1 : 0,
    xp: state.xp + xpForAnswer(q.level, isRight, state.combo),
    correct: state.correct + (isRight ? 1 : 0),
    missed: isRight ? state.missed : [...state.missed, q.id],
    log: [...state.log, { questionId: q.id, correct: isRight }],
    status,
  };
}

export function ratio(state: BattleState): number {
  return state.log.length === 0 ? 0 : state.correct / state.log.length;
}
