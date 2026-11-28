"use client";

import { useState } from "react";
import { CandleHp, GrimoirePanel, RuneButton } from "@/components/ui";
import { answer, currentQuestion, ratio, startBattle, type BattleState } from "@/lib/game/battle";
import type { Question } from "@/lib/game/types";

type Props = {
  title: string;
  questions: readonly Question[];
  maxHp: number;
  /** Guardian flavour line shown above the question. */
  taunt?: string;
  onFinish: (state: BattleState) => void;
  finishLabel?: string;
};

/** Turn-based fight: a wrong answer snuffs a candle, losing the last one ends the fight. */
export function QuizBattle({ title, questions, maxHp, taunt, onFinish, finishLabel = "Continue" }: Readonly<Props>) {
  const [state, setState] = useState<BattleState>(() => startBattle(questions, maxHp));
  const [picked, setPicked] = useState<number | null>(null);

  const question = currentQuestion(state);
  const last = state.log.at(-1);
  const lastQuestion = last ? state.questions.find((q) => q.id === last.questionId) : undefined;

  function choose(index: number) {
    if (picked !== null || !question) return;
    setPicked(index);
    setState((s) => answer(s, index));
  }

  // After an answer the state has already advanced; show feedback until the player continues.
  const showingFeedback = picked !== null && lastQuestion !== undefined;
  const fightOver = state.status !== "fighting";

  if (fightOver && !showingFeedback) {
    const won = state.status === "won";
    return (
      <GrimoirePanel title={won ? "Victory" : "The candles go out"}>
        <CandleHp current={state.hp} max={state.maxHp} label="Candles remaining" />
        <p className="mt-4 text-parchment" role="status">
          {won
            ? `You answered ${state.correct} of ${state.log.length} correctly and earned ${state.xp} XP.`
            : "Darkness takes the room. Relight the candles and try again."}
        </p>
        <p className="mt-1 text-sm text-parchment-dim">Accuracy {Math.round(ratio(state) * 100)}%</p>
        <RuneButton className="mt-6" onClick={() => onFinish(state)}>{won ? finishLabel : "Retreat and retry"}</RuneButton>
      </GrimoirePanel>
    );
  }

  const shown = showingFeedback ? lastQuestion : question;
  if (!shown) return null;
  const position = showingFeedback ? state.log.length : state.index + 1;

  return (
    <GrimoirePanel title={title}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <CandleHp current={state.hp} max={state.maxHp} label="Your candles" />
        <p className="text-sm text-parchment-dim" aria-live="polite">
          Question {position} of {state.questions.length} · {state.xp} XP{state.combo > 1 ? ` · combo x${state.combo}` : ""}
        </p>
      </div>
      {taunt && !showingFeedback && state.index === 0 ? <p className="mt-4 italic text-rune">&ldquo;{taunt}&rdquo;</p> : null}
      <h3 className="mt-6 text-lg font-semibold text-parchment">{shown.prompt}</h3>
      <ul className="mt-4 grid gap-3">
        {shown.options.map((option, index) => {
          const isAnswer = showingFeedback && index === shown.answer;
          const isWrongPick = showingFeedback && index === picked && index !== shown.answer;
          let style = "border-crypt-border hover:bg-crypt-raised";
          if (isAnswer) style = "border-ghost bg-crypt-raised";
          else if (isWrongPick) style = "border-blood bg-crypt-raised";
          return (
            <li key={option}>
              <button
                type="button"
                disabled={showingFeedback}
                onClick={() => choose(index)}
                className={`w-full rounded-md border px-4 py-3 text-left text-parchment transition-colors disabled:cursor-default ${style}`}
              >
                <span className="font-display text-sm text-parchment-dim">{String.fromCharCode(65 + index)}.</span> {option}
                {isAnswer ? <span className="ml-2 text-ghost"> (correct)</span> : null}
                {isWrongPick ? <span className="ml-2 text-blood"> (snuffed a candle)</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {showingFeedback ? (
        <div className="mt-6" role="status">
          <p className="text-parchment"><span className="font-display text-candle">The Archivist:</span> {shown.explanation}</p>
          <RuneButton className="mt-4" onClick={() => setPicked(null)}>
            {fightOver ? "See the outcome" : "Next question"}
          </RuneButton>
        </div>
      ) : null}
    </GrimoirePanel>
  );
}
