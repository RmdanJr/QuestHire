import type { CodeTest } from "@/lib/content/problems";
import type { RunSummary } from "./types";

/**
 * Server-side runner for a self-hosted Judge0 CE 1.13.1 instance (Task 10 infrastructure).
 * The program prints one JSON line with the results, so the harness is language-agnostic on our side.
 *
 * Server facts (docs/judge0-ec2-plan.md section 7):
 * - JavaScript is language 63 (Node.js 12.14.0), Python 3 is 71 (3.8.1). Id 93 does not exist.
 * - Source, stdin and output travel as base64 (compile output can hold non-UTF-8 bytes).
 * - CloudFront times out origin requests after 30 s, so we submit with wait=false and poll.
 */
export type Judge0Config = { baseUrl: string; token?: string };

export type Judge0Language = "javascript" | "python";

export const JUDGE0_JS_LANGUAGE_ID = 63;
export const JUDGE0_PYTHON_LANGUAGE_ID = 71;

const LANGUAGE_IDS: Record<Judge0Language, number> = {
  javascript: JUDGE0_JS_LANGUAGE_ID,
  python: JUDGE0_PYTHON_LANGUAGE_ID,
};

export type Judge0RunOptions = {
  language?: Judge0Language;
  /** Overall time allowed for the submission to finish, in ms. */
  timeoutMs?: number;
  /** First poll delay in ms. It doubles after each poll up to maxPollDelayMs. */
  initialPollDelayMs?: number;
  maxPollDelayMs?: number;
  /** Per-request limit in ms; keep well below CloudFront's 30 s origin timeout. */
  requestTimeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

const DEFAULTS = {
  timeoutMs: 25_000,
  initialPollDelayMs: 250,
  maxPollDelayMs: 2_000,
  requestTimeoutMs: 10_000,
};

/** Node 12 compatible: no `??`, `?.`, top-level await, or newer syntax. */
export function buildJsHarness(source: string, functionName: string, tests: readonly CodeTest[]): string {
  return `${source}
const __tests = ${JSON.stringify(tests)};
const __out = __tests.map(function (t, index) {
  const hidden = t.hidden === true;
  try {
    const actual = ${functionName}.apply(null, JSON.parse(JSON.stringify(t.args)));
    const passed = JSON.stringify(actual) === JSON.stringify(t.expected);
    const message = passed ? "Passed" : hidden ? "Failed a hidden test" : "Expected " + JSON.stringify(t.expected) + ", got " + JSON.stringify(actual);
    return { index: index, hidden: hidden, passed: passed, message: message };
  } catch (e) {
    return { index: index, hidden: hidden, passed: false, message: String(e && e.message || e) };
  }
});
console.log("__RESULT__" + JSON.stringify(__out));
`;
}

/** Python 3.8 compatible harness with the same output contract as the JS one. */
export function buildPythonHarness(source: string, functionName: string, tests: readonly CodeTest[]): string {
  return `import json as __json
${source}

__tests = __json.loads(${JSON.stringify(JSON.stringify(tests))})
__out = []
for __i, __t in enumerate(__tests):
    __hidden = __t.get("hidden") is True
    try:
        __actual = ${functionName}(*__json.loads(__json.dumps(__t["args"])))
        __passed = __json.dumps(__actual) == __json.dumps(__t["expected"])
        if __passed:
            __msg = "Passed"
        elif __hidden:
            __msg = "Failed a hidden test"
        else:
            __msg = "Expected " + __json.dumps(__t["expected"]) + ", got " + __json.dumps(__actual)
        __out.append({"index": __i, "hidden": __hidden, "passed": __passed, "message": __msg})
    except Exception as __e:
        __out.append({"index": __i, "hidden": __hidden, "passed": False, "message": str(__e) or type(__e).__name__})
print("__RESULT__" + __json.dumps(__out))
`;
}

export function parseJudge0Output(stdout: string | null, total: number): RunSummary {
  const line = (stdout ?? "").split("\n").find((l) => l.startsWith("__RESULT__"));
  if (!line) return { compileError: "No result returned.", outcomes: [], passed: 0, total };
  const outcomes = JSON.parse(line.slice("__RESULT__".length)) as RunSummary["outcomes"];
  return { compileError: null, outcomes, passed: outcomes.filter((o) => o.passed).length, total: outcomes.length };
}

export const toBase64 = (text: string): string => Buffer.from(text, "utf8").toString("base64");
export const fromBase64 = (text: string | null | undefined): string | null =>
  text == null ? null : Buffer.from(text, "base64").toString("utf8");

type RawSubmission = {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  status?: { id: number; description: string };
};

type Decoded = {
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  message: string | null;
  statusId: number;
  statusDescription: string;
};

function decode(raw: RawSubmission): Decoded {
  return {
    stdout: fromBase64(raw.stdout),
    stderr: fromBase64(raw.stderr),
    compileOutput: fromBase64(raw.compile_output),
    message: fromBase64(raw.message),
    statusId: raw.status?.id ?? 0,
    statusDescription: raw.status?.description ?? "Unknown status",
  };
}

const MEMORY_PATTERN = /MemoryError|out of memory|Cannot allocate memory|heap out of memory/i;

/** Judge0 status ids: 1 In Queue, 2 Processing, 3 Accepted, 5 TLE, 6 Compilation Error, 7-12 runtime errors, 13-14 server errors. */
function toSummary(d: Decoded, total: number): RunSummary {
  const fail = (compileError: string): RunSummary => ({ compileError, outcomes: [], passed: 0, total });
  if (d.statusId === 6) return fail(d.compileOutput ?? "Compile error");
  if (d.statusId === 5) return fail("Time limit exceeded.");
  if (d.statusId !== 3) {
    const detail = [d.stderr, d.message].filter(Boolean).join("\n");
    if (MEMORY_PATTERN.test(detail) || /memory/i.test(d.statusDescription)) return fail("Memory limit exceeded.");
    return fail(d.stderr ?? d.message ?? d.statusDescription);
  }
  return parseJudge0Output(d.stdout, total);
}

export async function runOnJudge0(
  config: Judge0Config,
  source: string,
  functionName: string,
  tests: readonly CodeTest[],
  fetchImpl: typeof fetch = fetch,
  options: Judge0RunOptions = {},
): Promise<RunSummary> {
  const language = options.language ?? "javascript";
  const opt = { ...DEFAULTS, ...options };
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? Date.now;
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(config.token ? { "X-Auth-Token": config.token } : {}),
  };
  const signal = () => AbortSignal.timeout(opt.requestTimeoutMs);

  const program =
    language === "python" ? buildPythonHarness(source, functionName, tests) : buildJsHarness(source, functionName, tests);
  const created = await fetchImpl(`${config.baseUrl}/submissions?base64_encoded=true&wait=false`, {
    method: "POST",
    headers,
    signal: signal(),
    body: JSON.stringify({
      language_id: LANGUAGE_IDS[language],
      source_code: toBase64(program),
      cpu_time_limit: 2,
      memory_limit: 128000,
    }),
  });
  if (!created.ok) throw new Error(`Judge0 returned ${created.status}`);
  const { token } = (await created.json()) as { token?: string };
  if (!token) throw new Error("Judge0 did not return a submission token");

  const deadline = now() + opt.timeoutMs;
  let delay = opt.initialPollDelayMs;
  const url = `${config.baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=stdout,stderr,compile_output,message,status`;
  for (;;) {
    await sleep(delay);
    const res = await fetchImpl(url, { headers, signal: signal() });
    if (!res.ok) throw new Error(`Judge0 returned ${res.status}`);
    const decoded = decode((await res.json()) as RawSubmission);
    if (decoded.statusId > 2) return toSummary(decoded, tests.length);
    if (now() >= deadline) throw new Error("Judge0 timed out waiting for the result");
    delay = Math.min(delay * 2, opt.maxPollDelayMs);
  }
}
