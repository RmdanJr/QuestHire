import type { CodeProblem } from "@/lib/content/problems";
import type { RunSummary } from "./types";
import { runInWorker } from "./worker";

export type RunnerName = "judge0" | "browser";
export type RunOutcome = RunSummary & { runner: RunnerName };

/** Short, because the Judge0 instance is usually stopped and the browser must take over quickly. */
export const SERVER_TIMEOUT_MS = 9_000;

function isSummary(value: unknown): value is RunSummary {
  const v = value as RunSummary | null;
  return !!v && typeof v === "object" && Array.isArray(v.outcomes) && typeof v.passed === "number" && typeof v.total === "number";
}

/** Tries Judge0 through the server route, then falls back to the Web Worker (2 s limit). */
export async function runCode(
  problem: CodeProblem,
  source: string,
  fetchImpl: typeof fetch = fetch,
): Promise<RunOutcome> {
  try {
    const res = await fetchImpl("/api/code/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ problemId: problem.id, language: "javascript", source }),
      signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
    });
    if (res.ok) {
      const data: unknown = await res.json();
      if (isSummary(data)) return { ...data, runner: "judge0" };
    }
  } catch {
    // network error or timeout: use the browser
  }
  return { ...(await runInWorker(source, problem.functionName, problem.tests)), runner: "browser" };
}
