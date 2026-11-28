"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { DESIGN_ATTRIBUTION, DESIGN_PROBLEMS, type DesignProblem, type DesignStage } from "@/lib/content/design";
import { gradeStage, type StageGrade } from "@/lib/game/design-grade";
import type { Critique } from "@/lib/llm/schemas";

type Props = {
  /** Called with the average rubric score once every stage has passed. */
  onFinish: (score: number) => void;
};

type CritiqueResult = { critique: Critique | null; note: string | null };

async function fetchCritique(problem: DesignProblem, stage: DesignStage, answer: string): Promise<CritiqueResult> {
  try {
    const res = await fetch("/api/llm/critique", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ problem: problem.title, scenario: problem.scenario, stage: stage.title, answer }),
    });
    if (!res.ok) {
      return { critique: null, note: "The Archivist's deeper sight is not available right now. The rubric above still applies." };
    }
    const data = (await res.json()) as { critique: Critique };
    return { critique: data.critique, note: null };
  } catch {
    return { critique: null, note: "The Archivist could not be reached. The rubric above still applies." };
  }
}

function Attribution() {
  return (
    <p className="mt-6 text-xs text-parchment-dim">
      {DESIGN_ATTRIBUTION.text}{" "}
      <a href={DESIGN_ATTRIBUTION.url} className="text-ghost underline" target="_blank" rel="noreferrer">
        System Design Primer ({DESIGN_ATTRIBUTION.license})
      </a>
    </p>
  );
}

function StageFeedback({ grade, isLast, onNext }: Readonly<{ grade: StageGrade; isLast: boolean; onNext: () => void }>) {
  return (
    <output className="mt-4 block">
      <span className={`block ${grade.passed ? "text-ghost" : "text-blood"}`}>
        {grade.passed ? "Stage cleared." : "Not enough yet."} You covered {grade.hit.length} of {grade.hit.length + grade.missed.length} key points.
      </span>
      {grade.hit.length > 0 ? <span className="mt-1 block text-sm text-parchment-dim">Covered: {grade.hit.join(", ")}</span> : null}
      {grade.missed.length > 0 ? <span className="mt-1 block text-sm text-parchment-dim">Missing: {grade.missed.join(", ")}</span> : null}
      {grade.passed ? (
        <RuneButton className="mt-3" onClick={onNext}>{isLast ? "Finish the design" : "Next stage"}</RuneButton>
      ) : null}
    </output>
  );
}

function CritiqueView({ critique }: Readonly<{ critique: Critique }>) {
  return (
    <output className="mt-4 block rounded-md border border-crypt-border p-3">
      <span className="block text-candle">Archivist score: {critique.score} of 10</span>
      {critique.strengths.length > 0 ? <span className="mt-1 block text-sm text-parchment">Strengths: {critique.strengths.join(" ")}</span> : null}
      {critique.gaps.length > 0 ? <span className="mt-1 block text-sm text-parchment">Gaps: {critique.gaps.join(" ")}</span> : null}
      <span className="mt-1 block text-sm text-ghost">Follow-up: {critique.followUp}</span>
    </output>
  );
}

function DesignDone({ problem, scores, onFinish }: Readonly<{ problem: DesignProblem; scores: number[]; onFinish: (score: number) => void }>) {
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  return (
    <GrimoirePanel title="Design complete">
      <output className="block text-parchment">
        You cleared every stage of &ldquo;{problem.title}&rdquo; with an average rubric match of {Math.round(average * 100)}%.
      </output>
      <RuneButton className="mt-6" onClick={() => onFinish(average)}>Continue</RuneButton>
      <Attribution />
    </GrimoirePanel>
  );
}

export function DesignStudio({ onFinish }: Readonly<Props>) {
  const [problemId, setProblemId] = useState(DESIGN_PROBLEMS[0].id);
  const [stageIndex, setStageIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [grade, setGrade] = useState<StageGrade | null>(null);
  const [critique, setCritique] = useState<CritiqueResult>({ critique: null, note: null });
  const [scores, setScores] = useState<number[]>([]);

  const problem = DESIGN_PROBLEMS.find((p) => p.id === problemId) ?? DESIGN_PROBLEMS[0];
  const stage = problem.stages[stageIndex];
  if (scores.length === problem.stages.length) return <DesignDone problem={problem} scores={scores} onFinish={onFinish} />;

  const clearFeedback = () => {
    setGrade(null);
    setCritique({ critique: null, note: null });
  };

  function pickProblem(id: string) {
    setProblemId(id);
    setStageIndex(0);
    setScores([]);
    setAnswer("");
    clearFeedback();
  }

  function next() {
    if (!grade) return;
    setScores([...scores, grade.ratio]);
    setStageIndex(stageIndex + 1);
    setAnswer("");
    clearFeedback();
  }

  async function askArchivist() {
    setCritique({ critique: null, note: "The Archivist is reading..." });
    setCritique(await fetchCritique(problem, stage, answer));
  }

  const tooShort = answer.trim().length < 20;

  return (
    <GrimoirePanel title={`Design Studio: ${problem.title}`}>
      <label htmlFor="design-problem" className="block font-display text-sm text-parchment-dim">Choose a scenario</label>
      <select
        id="design-problem"
        value={problemId}
        onChange={(e) => pickProblem(e.target.value)}
        className="mt-1 rounded-md border border-crypt-border bg-void px-3 py-2 text-parchment"
      >
        {DESIGN_PROBLEMS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
      </select>
      <p className="mt-4 text-parchment">{problem.scenario}</p>
      <p className="mt-2 text-sm text-parchment-dim">Stage {stageIndex + 1} of {problem.stages.length}: {stage.title}</p>
      <h3 className="mt-2 text-lg font-semibold text-candle">{stage.prompt}</h3>
      <label htmlFor="design-answer" className="sr-only">Your answer for {stage.title}</label>
      <textarea
        id="design-answer"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={7}
        className="mt-3 w-full rounded-md border border-crypt-border bg-void p-3 text-parchment"
        placeholder="Write like you would speak to the interviewer. Name components, numbers and trade-offs."
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <RuneButton onClick={() => { setGrade(gradeStage(answer, stage.keyPoints)); setCritique({ critique: null, note: null }); }} disabled={tooShort}>Submit stage</RuneButton>
        <RuneButton variant="ghost" onClick={askArchivist} disabled={tooShort}>Ask the Archivist (AI)</RuneButton>
      </div>
      {grade ? <StageFeedback grade={grade} isLast={stageIndex === problem.stages.length - 1} onNext={next} /> : null}
      {critique.note ? <output className="mt-3 block text-sm text-parchment-dim">{critique.note}</output> : null}
      {critique.critique ? <CritiqueView critique={critique.critique} /> : null}
      <Attribution />
    </GrimoirePanel>
  );
}
