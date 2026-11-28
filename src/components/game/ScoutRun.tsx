"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import {
  SCOUT_LENGTH, answerScout, isScoutDone, pickScoutQuestion, scoutResult, startScout,
  type ScoutResult, type ScoutState,
} from "@/lib/game/staircase";
import type { Question } from "@/lib/game/types";
import { xpForAnswer } from "@/lib/game/xp";

type Props = {
  topicName: string;
  pool: readonly Question[];
  onDone: (result: ScoutResult, xp: number) => void;
};

/** Adaptive placement: starts at level 2, climbs on right answers, falls on wrong ones. No candles at stake. */
export function ScoutRun({ topicName, pool, onDone }: Readonly<Props>) {
  const [state, setState] = useState<ScoutState>(startScout);
  const [xp, setXp] = useState(0);
  const [feedback, setFeedback] = useState<{ question: Question; picked: number } | null>(null);

  const done = isScoutDone(state, pool);
  const question = feedback ? null : pickScoutQuestion(state, pool);
  const total = Math.min(SCOUT_LENGTH, pool.length);

  function choose(q: Question, index: number) {
    const correct = index === q.answer;
    setState((s) => answerScout(s, q, correct));
    setXp((v) => v + xpForAnswer(q.level, correct, 0));
    setFeedback({ question: q, picked: index });
  }

  if (done && !feedback) {
    const result = scoutResult(state);
    return (
      <GrimoirePanel title="Scout complete">
        <p className="text-parchment" role="status">
          {result.perfect
            ? "A perfect scout. The Archivist waves you past the lore scrolls."
            : `You placed at level ${result.level}. The Archivist has scrolls for the gaps.`}
        </p>
        <p className="mt-1 text-sm text-parchment-dim">Starting mastery {result.mastery}%</p>
        <RuneButton className="mt-6" onClick={() => onDone(result, xp)}>
          {result.perfect ? "Go to battle" : "Read the lore"}
        </RuneButton>
      </GrimoirePanel>
    );
  }

  const shown = feedback?.question ?? question;
  if (!shown) return null;
  const position = feedback ? state.answers.length : state.answers.length + 1;

  return (
    <GrimoirePanel title={`Scout: ${topicName}`}>
      <p className="text-sm text-parchment-dim" aria-live="polite">
        Question {position} of {total} · difficulty {shown.level} of 3
      </p>
      <h3 className="mt-4 text-lg font-semibold text-parchment">{shown.prompt}</h3>
      <ul className="mt-4 grid gap-3">
        {shown.options.map((option, index) => {
          const isAnswer = feedback !== null && index === shown.answer;
          const isWrong = feedback !== null && index === feedback.picked && index !== shown.answer;
          let style = "border-crypt-border hover:bg-crypt-raised";
          if (isAnswer) style = "border-ghost bg-crypt-raised";
          else if (isWrong) style = "border-blood bg-crypt-raised";
          return (
            <li key={option}>
              <button
                type="button"
                disabled={feedback !== null}
                onClick={() => choose(shown, index)}
                className={`w-full rounded-md border px-4 py-3 text-left text-parchment transition-colors disabled:cursor-default ${style}`}
              >
                {option}
                {isAnswer ? <span className="ml-2 text-ghost"> (correct)</span> : null}
                {isWrong ? <span className="ml-2 text-blood"> (your answer)</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {feedback ? (
        <div className="mt-6" role="status">
          <p className="text-parchment"><span className="font-display text-candle">The Archivist:</span> {shown.explanation}</p>
          <RuneButton className="mt-4" onClick={() => setFeedback(null)}>
            {done ? "See your placement" : "Next question"}
          </RuneButton>
        </div>
      ) : null}
    </GrimoirePanel>
  );
}
