import { runInNewContext } from "node:vm";
import type { CodeTest } from "@/lib/content/problems";
import type { RunSummary } from "@/lib/code-runner/types";
import { WORKER_SOURCE } from "@/lib/code-runner/worker";

/**
 * Runs the real worker source in a separate Node VM context with a fake `self`,
 * so the tests cover exactly the code that ships to the browser Worker.
 */
export function runHarness(source: string, functionName: string, tests: readonly CodeTest[]): RunSummary {
  let result: RunSummary | undefined;
  const self: { onmessage?: (e: { data: unknown }) => void; postMessage: (m: RunSummary) => void } = {
    postMessage: (m) => {
      result = m;
    },
  };
  runInNewContext(WORKER_SOURCE, { self, structuredClone, JSON, String }, { timeout: 2000 });
  self.onmessage?.({ data: { source, functionName, tests } });
  if (!result) throw new Error("Worker source posted nothing");
  // Objects built inside the VM have a different prototype; copy them so deep equality works.
  return JSON.parse(JSON.stringify(result)) as RunSummary;
}
