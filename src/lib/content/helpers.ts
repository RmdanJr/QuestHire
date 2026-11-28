import type { Level, LoreScroll, Question } from "@/lib/game/types";

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * Build a multiple-choice question. The right answer is placed at a position derived from
 * the id, so the key is not always first and the bank stays deterministic.
 */
export function mc(
  id: string,
  level: Level,
  prompt: string,
  correct: string,
  wrong: readonly [string, string, string],
  explanation: string,
): Question {
  const position = hash(id) % 4;
  const options = [...wrong];
  options.splice(position, 0, correct);
  return { id, level, prompt, options, answer: position, explanation };
}

export function scroll(level: Level, title: string, body: string): LoreScroll {
  return { level, title, body };
}
