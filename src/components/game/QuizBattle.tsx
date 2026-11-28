"use client";

import { useState } from "react";
import { CandleHp, GrimoirePanel, RuneButton } from "@/components/ui";
import { answer, currentQuestion, ratio, startBattle, type BattleState } from "@/lib/game/battle";
import type { Question } from "@/lib/game/types";
import { Art } from "@/components/art/Art";
import { useSound } from "@/components/sound/SoundProvider";
import { AnswerOptions } from "./AnswerOptions";

type Props = {
  title: string;
  questions: readonly Question[];
  maxHp: number;
  /** Guardian flavour line shown above the first question. */
  taunt?: string;
  onFinish: (state: BattleState) => void;
  finishLabel?: string;
  /** Art id of the guardian shown beside the fight. */
  portrait?: string;
};

function BattleResult({ state, finishLabel, onFinish }: Readonly<{ state: BattleState; finishLabel: string; onFinish: () => void }>) {
  const won = state.status === "won";
  const summary = won
    ? `You answered ${state.correct} of ${state.log.length} correctly and earned ${state.xp} XP.`
    : "Darkness takes the room. Relight the candles and try again.";
  return (
    <GrimoirePanel title={won ? "Victory" : "The candles go out"}>
      <CandleHp current={state.hp} max={state.maxHp} label="Candles remaining" />
      <output className="mt-4 block text-parchment">{summary}</output>
      <p className="mt-1 text-sm text-parchment-dim">Accuracy {Math.round(ratio(state) * 100)}%</p>
      <RuneButton className="mt-6" onClick={onFinish}>{won ? finishLabel : "Retreat and retry"}</RuneButton>
    </GrimoirePanel>
  );
}

/** Turn-based fight: a wrong answer snuffs a candle, losing the last one ends the fight. */
export function QuizBattle({ title, questions, maxHp, taunt, onFinish, finishLabel = "Continue", portrait }: Readonly<Props>) {
  const { play } = useSound();
  const [state, setState] = useState<BattleState>(() => startBattle(questions, maxHp));
  const [picked, setPicked] = useState<number | null>(null);

  const lastId = state.log.at(-1)?.questionId;
  const answered = picked !== null ? state.questions.find((q) => q.id === lastId) : undefined;
  const shown = answered ?? currentQuestion(state);
  const fightOver = state.status !== "fighting";

  if (fightOver && !answered) {
    return <BattleResult state={state} finishLabel={finishLabel} onFinish={() => onFinish(state)} />;
  }
  if (!shown) return null;

  const position = answered ? state.log.length : state.index + 1;
  const combo = state.combo > 1 ? ` · combo x${state.combo}` : "";
  const showTaunt = taunt && !answered && state.index === 0;

  function choose(index: number) {
    if (picked !== null) return;
    const next = answer(state, index);
    setPicked(index);
    setState(next);
    play(next.correct > state.correct ? "correct" : "wrong");
    if (next.status === "lost") play("defeat");
    else if (next.status === "won") play("relic");
  }

  return (
    <GrimoirePanel title={title}>
      {portrait ? <Art id={portrait} className="float-right mb-3 ml-4 w-28 sm:w-36" eager /> : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <CandleHp current={state.hp} max={state.maxHp} label="Your candles" />
        <p className="text-sm text-parchment-dim" aria-live="polite">
          Question {position} of {state.questions.length} · {state.xp} XP{combo}
        </p>
      </div>
      {showTaunt ? <p className="mt-4 italic text-rune">&ldquo;{taunt}&rdquo;</p> : null}
      <h3 className="mt-6 text-lg font-semibold text-parchment">{shown.prompt}</h3>
      <AnswerOptions question={shown} picked={answered ? picked : null} wrongNote="snuffed a candle" showLetters onChoose={choose} />
      {answered ? (
        <output className="mt-6 block">
          <span className="block text-parchment"><span className="font-display text-candle">The Archivist:</span> {shown.explanation}</span>
          <RuneButton className="mt-4" onClick={() => setPicked(null)}>
            {fightOver ? "See the outcome" : "Next question"}
          </RuneButton>
        </output>
      ) : null}
    </GrimoirePanel>
  );
}
