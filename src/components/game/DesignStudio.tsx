"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { DESIGN_ATTRIBUTION, DESIGN_PROBLEMS } from "@/lib/content/design";
import { gradeStage, type StageGrade } from "@/lib/game/design-grade";
import type { Critique } from "@/lib/llm/schemas";

type Props = {
  /** Called with the average rubric score once every stage has passed. */
  onFinish: (score: number) => void;
};

export function DesignStudio({ onFinish }: Readonly<Props>) {
  const [problemId, setProblemId] = useState(DESIGN_PROBLEMS[0].id);
  const problem = DESIGN_PROBLEMS.find((p) => p.id === problemId) ?? DESIGN_PROBLEMS[0];
  const [stageIndex, setStageIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [grade, setGrade] = useState<StageGrade | null>(null);
  const [critique, setCritique] = useState<Critique | null>(null);
  const [critiqueNote, setCritiqueNote] = useState<string | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const stage = problem.stages[stageIndex];
  const finished = scores.length === problem.stages.length;

  function pickProblem(id: string) {
    setProblemId(id);
    setStageIndex(0);
    setScores([]);
    setAnswer("");
    setGrade(null);
    setCritique(null);
    setCritiqueNote(null);
  }

  function submit() {
    setGrade(gradeStage(answer, stage.keyPoints));
    setCritique(null);
    setCritiqueNote(null);
  }

  function next() {
    if (!grade) return;
    setScores([...scores, grade.ratio]);
    setStageIndex(stageIndex + 1);
    setAnswer("");
    setGrade(null);
    setCritique(null);
    setCritiqueNote(null);
  }

  async function askArchivist() {
    setCritiqueNote("The Archivist is reading...");
    try {
      const res = await fetch("/api/llm/critique", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ problem: problem.title, scenario: problem.scenario, stage: stage.title, answer }),
      });
      if (!res.ok) {
        setCritiqueNote("The Archivist's deeper sight is not available right now. The rubric above still applies.");
        return;
      }
      const data = (await res.json()) as { critique: Critique };
      setCritique(data.critique);
      setCritiqueNote(null);
    } catch {
      setCritiqueNote("The Archivist could not be reached. The rubric above still applies.");
    }
  }

  if (finished) {
    const average = scores.reduce((a, b) => a + b, 0) / scores.length;
    return (
      <GrimoirePanel title="Design complete">
        <p className="text-parchment" role="status">
          You cleared every stage of &ldquo;{problem.title}&rdquo; with an average rubric match of {Math.round(average * 100)}%.
        </p>
        <RuneButton className="mt-6" onClick={() => onFinish(average)}>Continue</RuneButton>
        <Attribution />
      </GrimoirePanel>
    );
  }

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
        <RuneButton onClick={submit} disabled={answer.trim().length < 20}>Submit stage</RuneButton>
        <RuneButton variant="ghost" onClick={askArchivist} disabled={answer.trim().length < 20}>Ask the Archivist (AI)</RuneButton>
      </div>
      {grade ? (
        <div className="mt-4" role="status">
          <p className={grade.passed ? "text-ghost" : "text-blood"}>
            {grade.passed ? "Stage cleared." : "Not enough yet."} You covered {grade.hit.length} of {grade.hit.length + grade.missed.length} key points.
          </p>
          {grade.hit.length > 0 ? <p className="mt-1 text-sm text-parchment-dim">Covered: {grade.hit.join(", ")}</p> : null}
          {grade.missed.length > 0 ? <p className="mt-1 text-sm text-parchment-dim">Missing: {grade.missed.join(", ")}</p> : null}
          {grade.passed ? (
            <RuneButton className="mt-3" onClick={next}>
              {stageIndex === problem.stages.length - 1 ? "Finish the design" : "Next stage"}
            </RuneButton>
          ) : null}
        </div>
      ) : null}
      {critiqueNote ? <p className="mt-3 text-sm text-parchment-dim" role="status">{critiqueNote}</p> : null}
      {critique ? (
        <div className="mt-4 rounded-md border border-crypt-border p-3" role="status">
          <p className="text-candle">Archivist score: {critique.score} of 10</p>
          {critique.strengths.length > 0 ? <p className="mt-1 text-sm text-parchment">Strengths: {critique.strengths.join(" ")}</p> : null}
          {critique.gaps.length > 0 ? <p className="mt-1 text-sm text-parchment">Gaps: {critique.gaps.join(" ")}</p> : null}
          <p className="mt-1 text-sm text-ghost">Follow-up: {critique.followUp}</p>
        </div>
      ) : null}
      <Attribution />
    </GrimoirePanel>
  );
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
