import { Worker } from "node:worker_threads";
import type { CodeTest } from "@/lib/content/problems";
import type { RunSummary } from "@/lib/code-runner/types";
import { WORKER_SOURCE } from "@/lib/code-runner/worker";

// Adapts the browser worker API (self.onmessage / self.postMessage) to a Node worker thread.
const NODE_SHIM = `
const { parentPort } = require("node:worker_threads");
const self = { postMessage: (m) => parentPort.postMessage(m) };
parentPort.on("message", (data) => self.onmessage({ data }));
`;

/**
 * Runs the real worker source in a separate Node worker thread, the same isolation the
 * browser gives it, so the tests cover exactly the code that ships.
 */
export function runHarness(
  source: string,
  functionName: string,
  tests: readonly CodeTest[],
  timeoutMs = 4000,
): Promise<RunSummary> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(NODE_SHIM + WORKER_SOURCE, { eval: true });
    const timer = setTimeout(() => {
      void worker.terminate();
      resolve({ compileError: "Time limit exceeded. Check for an infinite loop.", outcomes: [], passed: 0, total: tests.length });
    }, timeoutMs);
    worker.once("message", (summary: RunSummary) => {
      clearTimeout(timer);
      void worker.terminate();
      resolve(summary);
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.postMessage({ source, functionName, tests });
  });
}
