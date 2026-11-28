import { describe, expect, it, vi } from "vitest";
import * as acorn from "acorn";
import { buildJsHarness, buildPythonHarness, JUDGE0_JS_LANGUAGE_ID, JUDGE0_PYTHON_LANGUAGE_ID, parseJudge0Output, runOnJudge0 } from "@/lib/code-runner/judge0";
import { runHarness } from "./run-harness";

const tests = [{ args: [2, 3], expected: 5 }, { args: [1, 1], expected: 3, hidden: true }];

describe("worker harness", () => {
  it("passes, fails, and hides details of hidden tests", async () => {
    const r = await runHarness("function add(a,b){return a+b}", "add", tests);
    expect(r.passed).toBe(1);
    expect(r.outcomes[0].message).toBe("Passed");
    expect(r.outcomes[1]).toMatchObject({ passed: false, hidden: true, message: "Failed a hidden test" });
    const visible = await runHarness("function add(){return 0}", "add", [{ args: [1], expected: 2 }]);
    expect(visible.outcomes[0].message).toBe("Expected 2, got 0");
  });

  it("reports compile errors, missing functions, thrown errors and oversized source", async () => {
    expect((await runHarness("function (", "add", tests)).compileError).toBeTruthy();
    expect((await runHarness("const x = 1", "add", tests)).compileError).toMatch(/Define a function named add/);
    const thrown = await runHarness("function add(){throw new Error('boom')}", "add", tests);
    expect(thrown.outcomes[0].message).toBe("boom");
    expect((await runHarness("x".repeat(20_001), "add", tests)).compileError).toMatch(/too long/);
  });

  it("is stopped by the time limit on an infinite loop", async () => {
    const r = await runHarness("function add(){ while (true) {} }", "add", tests, 500);
    expect(r.compileError).toMatch(/Time limit/);
  });

  it("does not let a test mutate the shared arguments", async () => {
    const shared = [{ args: [[3, 1, 2]], expected: [1, 2, 3] }, { args: [[3, 1, 2]], expected: [1, 2, 3] }];
    expect((await runHarness("function s(a){return a.sort()}", "s", shared)).passed).toBe(2);
  });
});


const b64 = (s: string | null) => (s === null ? null : Buffer.from(s, "utf8").toString("base64"));
const resultLine = `__RESULT__${JSON.stringify([{ index: 0, hidden: false, passed: true, message: "Passed" }])}`;

type Raw = { stdout?: string | null; stderr?: string | null; compile_output?: string | null; message?: string | null; id: number; description?: string };
const finished = (r: Raw) => ({
  stdout: b64(r.stdout ?? null),
  stderr: b64(r.stderr ?? null),
  compile_output: b64(r.compile_output ?? null),
  message: b64(r.message ?? null),
  status: { id: r.id, description: r.description ?? "x" },
});

/** Fake Judge0: POST returns a token, then each GET returns the next queued body. */
function fakeJudge0(polls: unknown[]) {
  let i = 0;
  const calls: { url: string; init: { method?: string; headers: Record<string, string>; body?: string } }[] = [];
  const f = vi.fn(async (url: string, init: { method?: string; headers: Record<string, string>; body?: string }) => {
    calls.push({ url, init });
    if (init.method === "POST") return { ok: true, status: 201, json: async () => ({ token: "tok-1" }) };
    const body = polls[Math.min(i++, polls.length - 1)];
    return { ok: true, status: 200, json: async () => body };
  }) as unknown as typeof fetch;
  return { f, calls };
}

const fast = { sleep: async () => {}, now: () => 0 };
const cfg = { baseUrl: "http://j", token: "t" };

describe("judge0 harness", () => {
  it("embeds source and tests and uses language ids 63 and 71", () => {
    const h = buildJsHarness("function add(a,b){return a+b}", "add", tests);
    expect(h).toContain("function add");
    expect(h).toContain("__RESULT__");
    expect(JUDGE0_JS_LANGUAGE_ID).toBe(63);
    expect(JUDGE0_PYTHON_LANGUAGE_ID).toBe(71);
    expect(buildPythonHarness("def add(a, b):\n    return a + b", "add", tests)).toContain("__RESULT__");
  });

  it("parses under Node 12 (ES2019) syntax rules and avoids newer operators", () => {
    const h = buildJsHarness("function add(a,b){return a+b}", "add", tests);
    expect(() => acorn.parse(h, { ecmaVersion: 2019, sourceType: "script" })).not.toThrow();
    expect(h).not.toMatch(/\?\?|\?\./);
    expect(() => acorn.parse("const x = a ?? b;", { ecmaVersion: 2019 })).toThrow();
  });

  it("runs the generated JS harness and prints a parseable result", () => {
    const h = buildJsHarness("function add(a,b){return a+b}", "add", tests);
    const out: string[] = [];
    new Function("console", h)({ log: (s: string) => out.push(s) });
    expect(parseJudge0Output(out.join("\n"), 2)).toMatchObject({ passed: 1, total: 2 });
  });

  it("parses stdout and rejects missing results", () => {
    expect(parseJudge0Output(`noise\n${resultLine}\n`, 1)).toMatchObject({ passed: 1, total: 1, compileError: null });
    expect(parseJudge0Output(null, 2).compileError).toMatch(/No result/);
  });
});

describe("judge0 client", () => {
  it("submits with wait=false and base64, polls, and round-trips non-ASCII text", async () => {
    const { f, calls } = fakeJudge0([finished({ id: 1 }), finished({ id: 2 }), finished({ id: 3, stdout: `${resultLine}\n` })]);
    const r = await runOnJudge0(cfg, "// h\u00e9llo \u2713\nfunction add(a,b){return a+b}", "add", tests, f, fast);
    expect(r).toMatchObject({ passed: 1, compileError: null });
    expect(calls).toHaveLength(4);
    expect(calls[0].url).toBe("http://j/submissions?base64_encoded=true&wait=false");
    expect(calls[0].init.headers["X-Auth-Token"]).toBe("t");
    const sent = JSON.parse(calls[0].init.body as string);
    expect(sent.language_id).toBe(63);
    expect(Buffer.from(sent.source_code, "base64").toString("utf8")).toContain("// h\u00e9llo \u2713");
    expect(calls[1].url).toContain("/submissions/tok-1?base64_encoded=true");
  });

  it("uses language 71 for Python", async () => {
    const { f, calls } = fakeJudge0([finished({ id: 3, stdout: resultLine })]);
    await runOnJudge0(cfg, "def add(a, b):\n    return a + b", "add", tests, f, { ...fast, language: "python" });
    expect(JSON.parse(calls[0].init.body as string).language_id).toBe(71);
  });

  it("backs off between polls up to the cap", async () => {
    const delays: number[] = [];
    const { f } = fakeJudge0([finished({ id: 1 }), finished({ id: 1 }), finished({ id: 1 }), finished({ id: 1 }), finished({ id: 3, stdout: resultLine })]);
    await runOnJudge0(cfg, "x", "add", tests, f, { ...fast, sleep: async (ms) => void delays.push(ms), initialPollDelayMs: 100, maxPollDelayMs: 300 });
    expect(delays).toEqual([100, 200, 300, 300, 300]);
  });

  const run = (body: Raw) => runOnJudge0(cfg, "x", "add", tests, fakeJudge0([finished(body)]).f, fast);

  it("maps compile error, timeout, runtime error and memory limit", async () => {
    expect((await run({ id: 6, compile_output: "bad \u201cquote\u201d" })).compileError).toBe("bad \u201cquote\u201d");
    expect((await run({ id: 5 })).compileError).toMatch(/Time limit/);
    expect((await run({ id: 11, stderr: "oops" })).compileError).toBe("oops");
    expect((await run({ id: 11, stderr: "MemoryError" })).compileError).toMatch(/Memory limit/);
    expect((await run({ id: 13, message: "internal" })).compileError).toBe("internal");
    expect((await run({ id: 14, description: "Exec Format Error" })).compileError).toBe("Exec Format Error");
  });

  it("throws when polling exceeds the overall timeout", async () => {
    let t = 0;
    const { f } = fakeJudge0([finished({ id: 2 })]);
    await expect(
      runOnJudge0(cfg, "x", "add", tests, f, { sleep: async (ms) => void (t += ms), now: () => t, timeoutMs: 1000, initialPollDelayMs: 400 }),
    ).rejects.toThrow(/timed out/);
  });

  it("throws on HTTP errors and a missing token", async () => {
    const bad = (status: number) => vi.fn().mockResolvedValue({ ok: false, status, json: async () => ({}) }) as unknown as typeof fetch;
    await expect(runOnJudge0(cfg, "x", "add", tests, bad(500), fast)).rejects.toThrow("500");
    const noToken = vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({}) }) as unknown as typeof fetch;
    await expect(runOnJudge0(cfg, "x", "add", tests, noToken, fast)).rejects.toThrow(/token/);
    const pollFails = vi.fn(async (_u: string, init: { method?: string }) =>
      init.method === "POST" ? { ok: true, status: 201, json: async () => ({ token: "a" }) } : { ok: false, status: 502, json: async () => ({}) },
    ) as unknown as typeof fetch;
    await expect(runOnJudge0(cfg, "x", "add", tests, pollFails, fast)).rejects.toThrow("502");
  });
});
