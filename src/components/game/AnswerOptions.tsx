import type { Question } from "@/lib/game/types";

type Props = {
  question: Question;
  /** Index the player picked, or null before answering. */
  picked: number | null;
  /** Text added next to a wrong pick, for example "snuffed a candle". */
  wrongNote: string;
  showLetters?: boolean;
  onChoose: (index: number) => void;
};

function optionStyle(isAnswer: boolean, isWrongPick: boolean): string {
  if (isAnswer) return "border-ghost bg-crypt-raised";
  if (isWrongPick) return "border-blood bg-crypt-raised";
  return "border-crypt-border hover:bg-crypt-raised";
}

/** The answer buttons. After an answer they reveal the right option and mark a wrong pick. */
export function AnswerOptions({ question, picked, wrongNote, showLetters = false, onChoose }: Readonly<Props>) {
  const revealed = picked !== null;
  return (
    <ul className="mt-4 grid gap-3">
      {question.options.map((option, index) => {
        const isAnswer = revealed && index === question.answer;
        const isWrongPick = revealed && index === picked && index !== question.answer;
        return (
          <li key={option}>
            <button
              type="button"
              disabled={revealed}
              onClick={() => onChoose(index)}
              className={`w-full rounded-md border px-4 py-3 text-left text-parchment transition-colors disabled:cursor-default ${optionStyle(isAnswer, isWrongPick)}`}
            >
              {showLetters ? <span className="font-display text-sm text-parchment-dim">{String.fromCodePoint(65 + index)}. </span> : null}
              {option}
              {isAnswer ? <span className="ml-2 text-ghost"> (correct)</span> : null}
              {isWrongPick ? <span className="ml-2 text-blood"> ({wrongNote})</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
