import { describe, expect, it, vi } from "vitest";
import { buildJsHarness, JUDGE0_JS_LANGUAGE_ID, parseJudge0Output, runOnJudge0 } from "@/lib/code-runner/judge0";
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

describe("judge0", () => {
  it("builds a harness that embeds source and tests", async () => {
    const h = buildJsHarness("function add(a,b){return a+b}", "add", tests);
    expect(h).toContain("function add");
    expect(h).toContain("__RESULT__");
  });

  it("parses stdout and rejects missing results", async () => {
    const out = `noise\n__RESULT__${JSON.stringify([{ index: 0, hidden: false, passed: true, message: "Passed" }])}\n`;
    expect(parseJudge0Output(out, 1)).toMatchObject({ passed: 1, total: 1, compileError: null });
    expect(parseJudge0Output(null, 2).compileError).toMatch(/No result/);
  });

  const respond = (body: unknown, ok = true, status = 200) =>
    vi.fn().mockResolvedValue({ ok, status, json: async () => body }) as unknown as typeof fetch;

  it("posts to judge0 with the auth token and maps statuses", async () => {
    const stdout = `__RESULT__${JSON.stringify([{ index: 0, hidden: false, passed: true, message: "Passed" }])}`;
    const f = respond({ stdout, stderr: null, compile_output: null, status: { id: 3, description: "Accepted" } });
    const r = await runOnJudge0({ baseUrl: "http://j", token: "t" }, "src", "add", tests, f);
    expect(r.passed).toBe(1);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("http://j/submissions?base64_encoded=false&wait=true");
    expect(init.headers["X-Auth-Token"]).toBe("t");
    expect(JSON.parse(init.body).language_id).toBe(JUDGE0_JS_LANGUAGE_ID);

    const compile = await runOnJudge0({ baseUrl: "http://j" }, "x", "add", tests, respond({ stdout: null, stderr: null, compile_output: "bad", status: { id: 6, description: "Compilation Error" } }));
    expect(compile.compileError).toBe("bad");
    const tle = await runOnJudge0({ baseUrl: "http://j" }, "x", "add", tests, respond({ stdout: null, stderr: null, compile_output: null, status: { id: 5, description: "TLE" } }));
    expect(tle.compileError).toMatch(/Time limit/);
    const rt = await runOnJudge0({ baseUrl: "http://j" }, "x", "add", tests, respond({ stdout: null, stderr: "oops", compile_output: null, status: { id: 11, description: "Runtime" } }));
    expect(rt.compileError).toBe("oops");
    await expect(runOnJudge0({ baseUrl: "http://j" }, "x", "add", tests, respond({}, false, 500))).rejects.toThrow("500");
  });
});
