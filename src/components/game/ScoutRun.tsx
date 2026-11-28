"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import {
  SCOUT_LENGTH, answerScout, isScoutDone, pickScoutQuestion, scoutResult, startScout,
  type ScoutResult, type ScoutState,
} from "@/lib/game/staircase";
import type { Question } from "@/lib/game/types";
import { xpForAnswer } from "@/lib/game/xp";
import { useSound } from "@/components/sound/SoundProvider";
import { AnswerOptions } from "./AnswerOptions";

type Props = {
  topicName: string;
  pool: readonly Question[];
  onDone: (result: ScoutResult, xp: number) => void;
};

function ScoutSummary({ result, onContinue }: Readonly<{ result: ScoutResult; onContinue: () => void }>) {
  const message = result.perfect
    ? "A perfect scout. The Archivist waves you past the lore scrolls."
    : `You placed at level ${result.level}. The Archivist has scrolls for the gaps.`;
  return (
    <GrimoirePanel title="Scout complete">
      <output className="block text-parchment">{message}</output>
      <p className="mt-1 text-sm text-parchment-dim">Starting mastery {result.mastery}%</p>
      <RuneButton className="mt-6" onClick={onContinue}>{result.perfect ? "Go to battle" : "Read the lore"}</RuneButton>
    </GrimoirePanel>
  );
}

/** Adaptive placement: starts at level 2, climbs on right answers, falls on wrong ones. No candles at stake. */
export function ScoutRun({ topicName, pool, onDone }: Readonly<Props>) {
  const { play } = useSound();
  const [state, setState] = useState<ScoutState>(startScout);
  const [xp, setXp] = useState(0);
  const [feedback, setFeedback] = useState<{ question: Question; picked: number } | null>(null);

  const done = isScoutDone(state, pool);
  if (done && !feedback) {
    const result = scoutResult(state);
    return <ScoutSummary result={result} onContinue={() => onDone(result, xp)} />;
  }

  const shown = feedback?.question ?? pickScoutQuestion(state, pool);
  if (!shown) return null;
  const total = Math.min(SCOUT_LENGTH, pool.length);
  const position = feedback ? state.answers.length : state.answers.length + 1;

  function choose(index: number) {
    if (feedback || !shown) return;
    const correct = index === shown.answer;
    play(correct ? "correct" : "wrong");
    setState((s) => answerScout(s, shown, correct));
    setXp((v) => v + xpForAnswer(shown.level, correct, 0));
    setFeedback({ question: shown, picked: index });
  }

  return (
    <GrimoirePanel title={`Scout: ${topicName}`}>
      <p className="text-sm text-parchment-dim" aria-live="polite">
        Question {position} of {total} · difficulty {shown.level} of 3
      </p>
      <h3 className="mt-4 text-lg font-semibold text-parchment">{shown.prompt}</h3>
      <AnswerOptions question={shown} picked={feedback?.picked ?? null} wrongNote="your answer" onChoose={choose} />
      {feedback ? (
        <output className="mt-6 block">
          <span className="block text-parchment"><span className="font-display text-candle">The Archivist:</span> {shown.explanation}</span>
          <RuneButton className="mt-4" onClick={() => setFeedback(null)}>
            {done ? "See your placement" : "Next question"}
          </RuneButton>
        </output>
      ) : null}
    </GrimoirePanel>
  );
}
