import type { CodeTest } from "@/lib/content/problems";
import type { RunSummary } from "./types";

/**
 * The only place player code is evaluated. It runs inside a throwaway Web Worker, which has no
 * access to the page, cookies or storage. Unit tests run this same source through `tests/run-harness.ts`.
 */
export const WORKER_SOURCE = String.raw`
self.onmessage = (e) => {
  const { source, functionName, tests } = e.data;
  const fail = (message) => self.postMessage({ compileError: message, outcomes: [], passed: 0, total: tests.length });
  if (source.length > 20000) return fail("Source is too long.");
  const deepEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let fn;
  try {
    fn = new Function(source + "\nreturn typeof " + functionName + " === 'function' ? " + functionName + " : undefined;")();
  } catch (err) {
    return fail(String((err && err.message) || err));
  }
  if (typeof fn !== "function") return fail("Define a function named " + functionName + ".");
  const outcomes = tests.map((t, index) => {
    const hidden = t.hidden === true;
    try {
      const actual = fn(...structuredClone(t.args));
      const passed = deepEqual(actual, t.expected);
      let message = "Passed";
      if (!passed) message = hidden ? "Failed a hidden test" : "Expected " + JSON.stringify(t.expected) + ", got " + JSON.stringify(actual);
      return { index, hidden, passed, message };
    } catch (err) {
      return { index, hidden, passed: false, message: String((err && err.message) || err) };
    }
  });
  self.postMessage({ compileError: null, outcomes, passed: outcomes.filter((o) => o.passed).length, total: outcomes.length });
};
`;

export const RUN_TIMEOUT_MS = 2000;

/** Run code in a Web Worker that is killed after a timeout, so infinite loops cannot hang the page. */
export function runInWorker(
  source: string,
  functionName: string,
  tests: readonly CodeTest[],
  timeoutMs: number = RUN_TIMEOUT_MS,
): Promise<RunSummary> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
    const worker = new Worker(url);
    const finish = (summary: RunSummary) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(summary);
    };
    const timer = setTimeout(
      () =>
        finish({
          compileError: "Time limit exceeded. Check for an infinite loop.",
          outcomes: [],
          passed: 0,
          total: tests.length,
        }),
      timeoutMs,
    );
    worker.onmessage = (e: MessageEvent<RunSummary>) => finish(e.data);
    worker.onerror = (e) =>
      finish({ compileError: e.message || "Runtime error", outcomes: [], passed: 0, total: tests.length });
    worker.postMessage({ source, functionName, tests });
  });
}
