"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import type { CodeProblem } from "@/lib/content/problems";
import { runCode, type RunOutcome } from "@/lib/code-runner/run";

type Props = {
  problems: readonly CodeProblem[];
  /** Called when every problem has passed all tests. */
  onSolved: (solved: number) => void;
};

/** Code editor and test runner. Code runs on the Judge0 server when it is awake, otherwise in a browser Web Worker with a 2 second limit. */
export function CodeDuel({ problems, onSolved }: Readonly<Props>) {
  const [index, setIndex] = useState(0);
  const [sources, setSources] = useState<Record<string, string>>({});
  const [solved, setSolved] = useState<string[]>([]);
  const [result, setResult] = useState<RunOutcome | null>(null);
  const [running, setRunning] = useState(false);
  const [hint, setHint] = useState(false);

  const problem = problems[index];
  const source = sources[problem.id] ?? problem.starter;
  const isSolved = solved.includes(problem.id);
  const allSolved = solved.length === problems.length;

  async function run() {
    setRunning(true);
    const summary = await runCode(problem, source);
    setResult(summary);
    setRunning(false);
    if (!summary.compileError && summary.passed === summary.total && !solved.includes(problem.id)) {
      setSolved((s) => [...s, problem.id]);
    }
  }

  function go(next: number) {
    setIndex(next);
    setResult(null);
    setHint(false);
  }

  return (
    <GrimoirePanel title={`Code duel: ${problem.title}`}>
      <nav aria-label="Problems" className="flex flex-wrap gap-2">
        {problems.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => go(i)}
            aria-current={i === index ? "true" : undefined}
            className={`rounded-md border px-3 py-1 text-sm ${i === index ? "border-candle text-candle" : "border-crypt-border text-parchment"}`}
          >
            {p.title}{solved.includes(p.id) ? " (solved)" : ""}
          </button>
        ))}
      </nav>
      <p className="mt-4 text-parchment">{problem.statement.replaceAll("`", "")}</p>
      <label htmlFor="code-editor" className="mt-4 block font-display text-sm text-parchment-dim">
        Your JavaScript (define {problem.functionName})
      </label>
      <textarea
        id="code-editor"
        value={source}
        onChange={(e) => setSources({ ...sources, [problem.id]: e.target.value })}
        spellCheck={false}
        rows={12}
        className="mt-1 w-full rounded-md border border-crypt-border bg-void p-3 font-mono text-sm text-parchment"
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <RuneButton onClick={run} disabled={running}>{running ? "Running..." : "Run tests"}</RuneButton>
        <RuneButton variant="ghost" onClick={() => setHint(true)}>Ask the Archivist for a hint</RuneButton>
      </div>
      {hint ? <p className="mt-3 text-ghost">Hint: {problem.hint}</p> : null}
      {result ? (
        <output className="mt-4 block">
          <p className="text-sm text-parchment-dim">
            Ran on: {result.runner === "judge0" ? "Judge0 server" : "your browser (Web Worker)"}
          </p>
          {result.compileError ? (
            <p className="text-blood">Error: {result.compileError}</p>
          ) : (
            <>
              <p className={result.passed === result.total ? "text-ghost" : "text-parchment"}>
                {result.passed} of {result.total} tests passed
              </p>
              <ul className="mt-2 grid gap-1 text-sm">
                {result.outcomes.map((o) => (
                  <li key={o.index} className={o.passed ? "text-ghost" : "text-blood"}>
                    {o.hidden ? "Hidden test" : `Test ${o.index + 1}`}: {o.message}
                  </li>
                ))}
              </ul>
            </>
          )}
        </output>
      ) : null}
      {isSolved && !allSolved ? <p className="mt-3 text-ghost">Solved. The skeleton crumbles. Pick the next problem.</p> : null}
      {allSolved ? (
        <div className="mt-6">
          <output className="block text-ghost">Every problem solved. The skeleton falls.</output>
          <RuneButton className="mt-3" onClick={() => onSolved(solved.length)}>Continue</RuneButton>
        </div>
      ) : null}
    </GrimoirePanel>
  );
}
