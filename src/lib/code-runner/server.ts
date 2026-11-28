import { z } from "zod";
import { CODE_PROBLEMS } from "@/lib/content/problems";
import { runOnJudge0, type Judge0Config, type Judge0Language } from "./judge0";
import type { RunSummary } from "./types";

export const MAX_SOURCE_LENGTH = 64 * 1024;

export const runRequestSchema = z.object({
  problemId: z.string().min(1).max(100),
  language: z.enum(["javascript", "python"]).default("javascript"),
  source: z.string().max(MAX_SOURCE_LENGTH),
});
export type RunRequest = z.infer<typeof runRequestSchema>;

export type ServerRunResult = { runner: "judge0" } & RunSummary;

/** Short limits: when the instance is stopped the app must fall back quickly (the browser waits too). */
const JUDGE0_OPTIONS = { timeoutMs: 6_000, requestTimeoutMs: 3_000 };

export function judge0ConfigFromEnv(env: { JUDGE0_URL?: string; JUDGE0_TOKEN?: string }): Judge0Config | null {
  let baseUrl = env.JUDGE0_URL?.trim();
  while (baseUrl?.endsWith("/")) baseUrl = baseUrl.slice(0, -1);
  if (!baseUrl) return null;
  return { baseUrl, token: env.JUDGE0_TOKEN?.trim() || undefined };
}

/**
 * Harness errors can quote the line that failed, and the harness line holds every test,
 * hidden ones included. Drop those lines and cap the length before anything reaches the client.
 */
export function sanitizeErrorText(text: string): string {
  const kept = text
    .split("\n")
    .filter((line) => !/__tests|__out|__RESULT__/.test(line))
    .join("\n")
    .trim();
  return kept.length > 600 ? `${kept.slice(0, 600)}...` : kept;
}

/**
 * Runs a bank problem on Judge0. Returns null when Judge0 is missing or fails in any way
 * (unreachable, timeout, 401, 5xx), so the caller can ask the browser to run it instead.
 */
export async function runProblemOnJudge0(
  config: Judge0Config | null,
  request: RunRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<ServerRunResult | "unknown-problem" | null> {
  const problem = CODE_PROBLEMS.find((p) => p.id === request.problemId);
  if (!problem) return "unknown-problem";
  if (!config) return null;
  try {
    const summary = await runOnJudge0(config, request.source, problem.functionName, problem.tests, fetchImpl, {
      ...JUDGE0_OPTIONS,
      language: request.language as Judge0Language,
    });
    return {
      runner: "judge0",
      ...summary,
      compileError: summary.compileError === null ? null : sanitizeErrorText(summary.compileError),
    };
  } catch {
    return null;
  }
}
