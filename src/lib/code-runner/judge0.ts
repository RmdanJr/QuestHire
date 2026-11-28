import type { CodeTest } from "@/lib/content/problems";
import type { RunSummary } from "./run-tests";

/**
 * Server-side runner for a self-hosted Judge0 CE instance (Task 10 infrastructure).
 * The program prints one JSON line with the results, so the harness is language-agnostic on our side.
 * Judge0 language 93 = JavaScript (Node.js 18).
 */
export type Judge0Config = { baseUrl: string; token?: string };

export const JUDGE0_JS_LANGUAGE_ID = 93;

export function buildJsHarness(source: string, functionName: string, tests: readonly CodeTest[]): string {
  return `${source}
const __tests = ${JSON.stringify(tests)};
const __out = __tests.map((t, index) => {
  const hidden = t.hidden === true;
  try {
    const actual = ${functionName}(...JSON.parse(JSON.stringify(t.args)));
    const passed = JSON.stringify(actual) === JSON.stringify(t.expected);
    const message = passed ? "Passed" : hidden ? "Failed a hidden test" : "Expected " + JSON.stringify(t.expected) + ", got " + JSON.stringify(actual);
    return { index, hidden, passed, message };
  } catch (e) {
    return { index, hidden, passed: false, message: String(e && e.message || e) };
  }
});
console.log("__RESULT__" + JSON.stringify(__out));
`;
}

export function parseJudge0Output(stdout: string | null, total: number): RunSummary {
  const line = (stdout ?? "").split("\n").find((l) => l.startsWith("__RESULT__"));
  if (!line) return { compileError: "No result returned.", outcomes: [], passed: 0, total };
  const outcomes = JSON.parse(line.slice("__RESULT__".length)) as RunSummary["outcomes"];
  return { compileError: null, outcomes, passed: outcomes.filter((o) => o.passed).length, total: outcomes.length };
}

export async function runOnJudge0(
  config: Judge0Config,
  source: string,
  functionName: string,
  tests: readonly CodeTest[],
  fetchImpl: typeof fetch = fetch,
): Promise<RunSummary> {
  const res = await fetchImpl(`${config.baseUrl}/submissions?base64_encoded=false&wait=true`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.token ? { "X-Auth-Token": config.token } : {}),
    },
    body: JSON.stringify({
      language_id: JUDGE0_JS_LANGUAGE_ID,
      source_code: buildJsHarness(source, functionName, tests),
      cpu_time_limit: 2,
      memory_limit: 128000,
    }),
  });
  if (!res.ok) throw new Error(`Judge0 returned ${res.status}`);
  const data = (await res.json()) as {
    stdout: string | null;
    stderr: string | null;
    compile_output: string | null;
    status: { id: number; description: string };
  };
  if (data.status.id === 6) {
    return { compileError: data.compile_output ?? "Compile error", outcomes: [], passed: 0, total: tests.length };
  }
  if (data.status.id === 5) {
    return { compileError: "Time limit exceeded.", outcomes: [], passed: 0, total: tests.length };
  }
  if (data.status.id !== 3) {
    return { compileError: data.stderr ?? data.status.description, outcomes: [], passed: 0, total: tests.length };
  }
  return parseJudge0Output(data.stdout, tests.length);
}
