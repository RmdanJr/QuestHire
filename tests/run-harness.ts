import type { CodeTest } from "@/lib/content/problems";
import { WORKER_SOURCE } from "@/lib/code-runner/worker";
import type { RunSummary } from "@/lib/code-runner/types";

/** Runs the real worker source in-process by faking the worker global, so tests cover what ships. */
export function runHarness(source: string, functionName: string, tests: readonly CodeTest[]): RunSummary {
  let result: RunSummary | undefined;
  const fakeSelf: { onmessage?: (e: { data: unknown }) => void; postMessage: (m: RunSummary) => void } = {
    postMessage: (m) => {
      result = m;
    },
  };
  new Function("self", WORKER_SOURCE)(fakeSelf);
  fakeSelf.onmessage?.({ data: { source, functionName, tests } });
  if (!result) throw new Error("Worker source posted nothing");
  return result;
}
