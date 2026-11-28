import { afterEach, describe, expect, it, vi } from "vitest";

// connection() only works inside a real request scope; stub it for unit tests.
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return { ...actual, connection: async () => undefined };
});
import { POST } from "@/app/api/llm/critique/route";
import { runInWorker } from "@/lib/code-runner/worker";

describe("runInWorker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function stubWorker(behaviour: "reply" | "silent" | "error") {
    const terminate = vi.fn();
    class FakeWorker {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: ((e: { message: string }) => void) | null = null;
      terminate = terminate;
      postMessage() {
        if (behaviour === "reply") queueMicrotask(() => this.onmessage?.({ data: { compileError: null, outcomes: [], passed: 1, total: 1 } }));
        if (behaviour === "error") queueMicrotask(() => this.onerror?.({ message: "" }));
      }
    }
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() }));
    return terminate;
  }

  it("returns the worker's answer and cleans up", async () => {
    const terminate = stubWorker("reply");
    await expect(runInWorker("src", "f", [])).resolves.toMatchObject({ passed: 1 });
    expect(terminate).toHaveBeenCalled();
  });

  it("kills the worker on a time limit and reports runtime errors", async () => {
    vi.useFakeTimers();
    const terminate = stubWorker("silent");
    const pending = runInWorker("while(true){}", "f", [], 50);
    await vi.advanceTimersByTimeAsync(60);
    await expect(pending).resolves.toMatchObject({ compileError: expect.stringContaining("Time limit") });
    expect(terminate).toHaveBeenCalled();
    vi.useRealTimers();
    stubWorker("error");
    await expect(runInWorker("x", "f", [])).resolves.toMatchObject({ compileError: "Runtime error" });
  });
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/llm/critique", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const valid = { problem: "Paste", scenario: "Design it", stage: "Requirements", answer: "We need create and read." };

describe("POST /api/llm/critique", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("rejects malformed bodies", async () => {
    expect((await POST(post("not json"))).status).toBe(400);
    expect((await POST(post({ ...valid, answer: "" }))).status).toBe(400);
  });

  it("answers 503 with a fallback flag when no model is configured", async () => {
    vi.stubEnv("LLM_PROVIDER", "");
    const res = await POST(post(valid));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ fallback: true });
  });

  it("returns 502 style fallback when the model call fails", async () => {
    vi.stubEnv("LLM_PROVIDER", "bedrock");
    vi.stubEnv("AWS_REGION", "us-east-1");
    vi.doMock("@/lib/llm/factory", () => ({ createLlmClient: () => ({ complete: async () => { throw new Error("boom"); } }) }));
    vi.resetModules();
    const { POST: failing } = await import("@/app/api/llm/critique/route");
    const res = await failing(post(valid, { "x-forwarded-for": "9.9.9.9" }));
    expect(res.status).toBe(500);
    vi.doUnmock("@/lib/llm/factory");
  });

  it("returns a validated critique and enforces the per-guest token cap", async () => {
    vi.stubEnv("GUEST_TOKEN_CAP", "10");
    vi.doMock("@/lib/llm/factory", () => ({
      createLlmClient: () => ({
        complete: async () => ({ text: '{"score":7,"strengths":["a"],"gaps":[],"followUp":"why?"}', inputTokens: 8, outputTokens: 8 }),
      }),
    }));
    vi.resetModules();
    const { POST: capped } = await import("@/app/api/llm/critique/route");
    const first = await capped(post(valid, { "x-forwarded-for": "1.2.3.4, 5.6.7.8" }));
    expect(first.status).toBe(200);
    expect((await first.json()).critique.score).toBe(7);
    const second = await capped(post(valid, { "x-forwarded-for": "1.2.3.4" }));
    expect(second.status).toBe(429);
    vi.doUnmock("@/lib/llm/factory");
  });

  it("answers 502 when the model keeps returning invalid output", async () => {
    vi.doMock("@/lib/llm/factory", () => ({ createLlmClient: () => ({ complete: async () => ({ text: "nope", inputTokens: 1, outputTokens: 1 }) }) }));
    vi.resetModules();
    const { POST: bad } = await import("@/app/api/llm/critique/route");
    expect((await bad(post(valid))).status).toBe(502);
    vi.doUnmock("@/lib/llm/factory");
  });
});
