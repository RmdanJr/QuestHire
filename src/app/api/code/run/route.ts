import { connection, NextResponse } from "next/server";
import { clientKey, SlidingWindowLimiter } from "@/lib/code-runner/rate-limit";
import { judge0ConfigFromEnv, MAX_SOURCE_LENGTH, runProblemOnJudge0, runRequestSchema } from "@/lib/code-runner/server";

const limiter = new SlidingWindowLimiter(10, 60_000);

/**
 * Runs a bank problem on Judge0. Whenever Judge0 cannot answer (not configured, stopped,
 * timeout, 401, 5xx) the route answers 503 `{ unavailable: true }` and the browser runs the
 * code in its Web Worker instead. The token stays on the server.
 */
export async function POST(request: Request) {
  await connection();
  const text = await request.text();
  if (text.length > MAX_SOURCE_LENGTH + 1024) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // fall through to validation error
  }
  const body = runRequestSchema.safeParse(json);
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!limiter.allow(clientKey(request.headers))) {
    return NextResponse.json({ unavailable: true, reason: "rate-limit" }, { status: 429 });
  }
  const result = await runProblemOnJudge0(judge0ConfigFromEnv({ JUDGE0_URL: process.env.JUDGE0_URL, JUDGE0_TOKEN: process.env.JUDGE0_TOKEN }), body.data);
  if (result === "unknown-problem") return NextResponse.json({ error: "Unknown problem" }, { status: 400 });
  if (!result) return NextResponse.json({ unavailable: true, reason: "judge0" }, { status: 503 });
  return NextResponse.json(result);
}
