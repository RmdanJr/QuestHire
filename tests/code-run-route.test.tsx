import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fc from "fast-check";

// connection() only works inside a real request scope; stub it for unit tests.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});
// Web Workers do not exist in jsdom, so run the real worker source in-process.
vi.mock("@/lib/code-runner/worker", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/code-runner/worker")>();
  const { runHarness } = await import("./run-harness");
  return { ...actual, runInWorker: async (s: string, fn: string, t: Parameters<typeof runHarness>[2]) => runHarness(s, fn, t) };
});

import { POST } from "@/app/api/code/run/route";
import { CodeDuel } from "@/components/game/CodeDuel";
import { clientKey, SlidingWindowLimiter } from "@/lib/code-runner/rate-limit";
import { runCode } from "@/lib/code-runner/run";
import { judge0ConfigFromEnv, sanitizeErrorText } from "@/lib/code-runner/server";
import { CODE_PROBLEMS } from "@/lib/content/problems";

const TOKEN = "super-secret-judge0-token";
const TWO_SUM =
  "function twoSum(n,t){const m=new Map();for(let i=0;i<n.length;i++){if(m.has(t-n[i]))return [m.get(t-n[i]),i];m.set(n[i],i);}}";
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

/** Fake Judge0: runs the submitted harness in-process and returns its stdout like the real service. */
function fakeJudge0(mode: "ok" | "down" | "unauthorized" | "server-error" = "ok") {
  const seenHeaders: string[] = [];
  let stored = "";
  const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    seenHeaders.push(headers.get("x-auth-token") ?? "");
    if (mode === "down") throw new TypeError("fetch failed");
    if (mode === "unauthorized") return new Response("no", { status: 401 });
    if (mode === "server-error") return new Response("no", { status: 502 });
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as { source_code: string };
      stored = Buffer.from(body.source_code, "base64").toString("utf8");
      return Response.json({ token: "sub-1" });
    }
    const out: string[] = [];
    new Function("console", stored)({ log: (s: string) => out.push(s) });
    return Response.json({ status: { id: 3, description: "Accepted" }, stdout: b64(out.join("\n") + "\n") });
  });
  return { f, seenHeaders };
}

function request(body: unknown, ip = "1.1.1.1", raw?: string) {
  return new Request("http://localhost/api/code/run", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: raw ?? JSON.stringify(body),
  });
}
let ipCounter = 0;
const freshIp = () => `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;

beforeEach(() => {
  vi.stubEnv("JUDGE0_URL", "http://judge0.test/");
  vi.stubEnv("JUDGE0_TOKEN", TOKEN);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("SlidingWindowLimiter", () => {
  it("allows up to the limit inside the window, then frees slots as hits age out", () => {
    const l = new SlidingWindowLimiter(3, 1000);
    expect([0, 100, 200, 300].map((t) => l.allow("a", t))).toEqual([true, true, true, false]);
    expect(l.allow("b", 300)).toBe(true);
    expect(l.allow("a", 1050)).toBe(true);
    expect(l.allow("a", 1150)).toBe(true);
    expect(l.allow("a", 1250)).toBe(true);
    expect(l.allow("a", 1260)).toBe(false);
  });
  it("never allows more than the limit within one window (property)", () => {
    expect(() => fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 60 }), fc.integer({ min: 1, max: 8 }), (times, limit) => {
        const l = new SlidingWindowLimiter(limit, 1000);
        const allowed = [...times].sort((a, b) => a - b).filter((t) => l.allow("k", t));
        return allowed.every((t) => allowed.filter((u) => u >= t && u < t + 1000).length <= limit);
      }),
    )).not.toThrow();
  });
  it("evicts the oldest key beyond maxKeys", () => {
    const l = new SlidingWindowLimiter(1, 1000, 2);
    l.allow("a", 0);
    l.allow("b", 0);
    l.allow("c", 0);
    expect(l.allow("a", 1)).toBe(true); // "a" was evicted, so it has a fresh window
    expect(l.allow("c", 1)).toBe(false);
  });
  it("reads the first forwarded address, then x-real-ip, then a shared bucket", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "9.9.9.9, 1.1.1.1" }))).toBe("9.9.9.9");
    expect(clientKey(new Headers({ "x-real-ip": "8.8.8.8" }))).toBe("8.8.8.8");
    expect(clientKey(new Headers())).toBe("local");
  });
});

describe("server helpers", () => {
  it("builds the Judge0 config only when a URL is set and trims slashes", () => {
    expect(judge0ConfigFromEnv({})).toBeNull();
    expect(judge0ConfigFromEnv({ JUDGE0_URL: "  " })).toBeNull();
    expect(judge0ConfigFromEnv({ JUDGE0_URL: "https://x.test//", JUDGE0_TOKEN: " t " })).toEqual({ baseUrl: "https://x.test", token: "t" });
    expect(judge0ConfigFromEnv({ JUDGE0_URL: "https://x.test" })).toEqual({ baseUrl: "https://x.test", token: undefined });
  });
  it("drops harness lines (which hold hidden tests) and caps error length", () => {
    const text = 'file.js:3\nconst __tests = [{"args":[[3,3],6],"expected":[0,1],"hidden":true}];\n^^^\nSyntaxError: x';
    const clean = sanitizeErrorText(text);
    expect(clean).not.toContain("hidden");
    expect(clean).toContain("SyntaxError: x");
    expect(sanitizeErrorText("x".repeat(2000)).length).toBeLessThan(700);
  });
});

describe("POST /api/code/run", () => {
  it("rejects invalid bodies, oversize source and unknown problems", async () => {
    expect((await POST(request(null, freshIp(), "not json"))).status).toBe(400);
    expect((await POST(request({ problemId: "two-sum" }, freshIp()))).status).toBe(400);
    expect((await POST(request({ problemId: "two-sum", language: "ruby", source: "x" }, freshIp()))).status).toBe(400);
    expect((await POST(request({ problemId: "two-sum", source: "x".repeat(64 * 1024 + 1) }, freshIp()))).status).toBe(400);
    expect((await POST(request({ problemId: "two-sum", source: "x" }, freshIp(), "x".repeat(70 * 1024)))).status).toBe(413);
    expect((await POST(request({ problemId: "nope", source: "x" }, freshIp()))).status).toBe(400);
  });

  it("runs on Judge0, reports runner judge0, hides hidden details and never returns the token", async () => {
    const { f, seenHeaders } = fakeJudge0();
    vi.stubGlobal("fetch", f);
    const res = await POST(request({ problemId: "two-sum", source: TWO_SUM }, freshIp()));
    expect(res.status).toBe(200);
    const text = await res.text();
    const json = JSON.parse(text);
    expect(json).toMatchObject({ runner: "judge0", compileError: null, passed: 4, total: 4 });
    expect(text).not.toContain(TOKEN);
    expect(seenHeaders.every((h) => h === TOKEN)).toBe(true);
    expect(f.mock.calls[0][0]).toBe("http://judge0.test/submissions?base64_encoded=true&wait=false");
    const failing = await (await POST(request({ problemId: "two-sum", source: "function twoSum(){return [9,9]}" }, freshIp()))).json();
    const hidden = failing.outcomes.filter((o: { hidden: boolean }) => o.hidden);
    expect(hidden).toHaveLength(2);
    expect(JSON.stringify(hidden)).not.toMatch(/Expected|\[9,9\]/);
  });

  it.each(["down", "unauthorized", "server-error"] as const)("answers 503 unavailable when Judge0 is %s", async (mode) => {
    vi.stubGlobal("fetch", fakeJudge0(mode).f);
    const res = await POST(request({ problemId: "two-sum", source: TWO_SUM }, freshIp()));
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ unavailable: true });
    expect(text).not.toContain(TOKEN);
  });

  it("answers 503 unavailable without calling anything when Judge0 is not configured", async () => {
    vi.stubEnv("JUDGE0_URL", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const res = await POST(request({ problemId: "two-sum", source: TWO_SUM }, freshIp()));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ unavailable: true, reason: "judge0" });
    expect(f).not.toHaveBeenCalled();
  });

  it("rate limits one client to 10 runs a minute with a 429 unavailable response", async () => {
    vi.stubEnv("JUDGE0_URL", "");
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await POST(request({ problemId: "two-sum", source: "x" }, ip))).status);
    expect(statuses.slice(0, 10).every((s) => s === 503)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect(await (await POST(request({ problemId: "two-sum", source: "x" }, ip))).json()).toMatchObject({ unavailable: true, reason: "rate-limit" });
    expect((await POST(request({ problemId: "two-sum", source: "x" }, freshIp()))).status).toBe(503);
  });
});

describe("runCode (client)", () => {
  const problem = CODE_PROBLEMS[0];
  const summary = { compileError: null, outcomes: [], passed: 4, total: 4 };
  it("uses the server result when the route answers", async () => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ ...summary, runner: "judge0" }));
    expect(await runCode(problem, TWO_SUM, f as unknown as typeof fetch)).toMatchObject({ runner: "judge0", passed: 4 });
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({ problemId: "two-sum", language: "javascript", source: TWO_SUM });
  });
  it.each([
    ["unavailable response", async () => Response.json({ unavailable: true }, { status: 503 })],
    ["rate limit", async () => Response.json({ unavailable: true }, { status: 429 })],
    ["network error", async () => { throw new TypeError("offline"); }],
    ["malformed body", async () => Response.json({ hello: 1 })],
  ])("falls back to the Web Worker on %s", async (_name, impl) => {
    const out = await runCode(problem, TWO_SUM, vi.fn(impl) as unknown as typeof fetch);
    expect(out).toMatchObject({ runner: "browser", passed: 4, total: 4 });
  });
});

describe("CodeDuel runner label", () => {
  it("runs in the browser and says so when the route is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ unavailable: true }, { status: 503 })));
    render(<CodeDuel problems={CODE_PROBLEMS.slice(0, 1)} onSolved={() => undefined} />);
    await userEvent.click(screen.getByRole("button", { name: "Run tests" }));
    expect(await screen.findByText(/0 of 4 tests passed/)).toBeInTheDocument();
    expect(screen.getByText(/Ran on: your browser/)).toBeInTheDocument();
  });
  it("shows Judge0 when the server ran the code", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ compileError: null, outcomes: [], passed: 4, total: 4, runner: "judge0" })));
    render(<CodeDuel problems={CODE_PROBLEMS.slice(0, 1)} onSolved={() => undefined} />);
    await userEvent.click(screen.getByRole("button", { name: "Run tests" }));
    expect(await screen.findByText(/4 of 4 tests passed/)).toBeInTheDocument();
    expect(screen.getByText(/Ran on: Judge0 server/)).toBeInTheDocument();
  });
});
