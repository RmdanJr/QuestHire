import type { CodeTest } from "@/lib/content/problems";

export type TestOutcome = {
  index: number;
  hidden: boolean;
  passed: boolean;
  /** Short message. Hidden tests never reveal arguments or expected values. */
  message: string;
};

export type RunSummary = {
  compileError: string | null;
  outcomes: TestOutcome[];
  passed: number;
  total: number;
};

export function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const SOURCE_LIMIT = 20_000;

/**
 * Run user source against tests. The source must define `functionName`.
 * This only runs in a sandboxed Web Worker in the browser (see worker.ts) or in unit tests,
 * never on the server with untrusted input.
 */
export function runTests(
  source: string,
  functionName: string,
  tests: readonly CodeTest[],
): RunSummary {
  const total = tests.length;
  if (source.length > SOURCE_LIMIT) {
    return { compileError: "Source is too long.", outcomes: [], passed: 0, total };
  }
  let fn: (...args: unknown[]) => unknown;
  try {
    fn = new Function(`${source}\nreturn typeof ${functionName} === "function" ? ${functionName} : undefined;`)();
  } catch (error) {
    return { compileError: error instanceof Error ? error.message : "Could not compile.", outcomes: [], passed: 0, total };
  }
  if (typeof fn !== "function") {
    return { compileError: `Define a function named ${functionName}.`, outcomes: [], passed: 0, total };
  }
  const outcomes = tests.map((test, index): TestOutcome => {
    const hidden = test.hidden === true;
    try {
      const actual = fn(...structuredClone(test.args));
      const passed = deepEqual(actual, test.expected);
      const message = passed
        ? "Passed"
        : hidden
          ? "Failed a hidden test"
          : `Expected ${JSON.stringify(test.expected)}, got ${JSON.stringify(actual)}`;
      return { index, hidden, passed, message };
    } catch (error) {
      return { index, hidden, passed: false, message: error instanceof Error ? error.message : "Threw an error" };
    }
  });
  return { compileError: null, outcomes, passed: outcomes.filter((o) => o.passed).length, total };
}
