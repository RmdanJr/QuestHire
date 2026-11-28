/**
 * Task 3 model spike. Dev-only: grades synthetic samples on several Bedrock models through
 * LLMClient and prints a summary. Writes raw results to .local/spike-results.json (gitignored).
 *
 *   npm run spike -- [--runs 2] [--models id1,id2] [--delay ms] [--dry]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { BedrockClient } from "../src/lib/llm/bedrock";
import { generateValidated } from "../src/lib/llm/structured";
import {
  MeteredClient,
  gradeSchema,
  gradingPrompt,
  percentile,
  summarize,
  type Price,
  type RunResult,
} from "../src/lib/llm/spike/metrics";
import { SAMPLES, type Sample } from "../src/lib/llm/spike/samples";

/** Hard ceiling for this script, below the USD 3 budget set by the user. */
const SPEND_CAP_USD = 2.5;

/** On-demand us-east-1 prices, USD per million tokens (see docs/model-spike.md for sources). */
const MODELS: { id: string; label: string; price: Price }[] = [
  { id: "us.amazon.nova-micro-v1:0", label: "Nova Micro", price: { input: 0.035, output: 0.14 } },
  { id: "us.amazon.nova-lite-v1:0", label: "Nova Lite", price: { input: 0.06, output: 0.24 } },
  { id: "global.amazon.nova-2-lite-v1:0", label: "Nova 2 Lite", price: { input: 0.3, output: 2.5 } },
  { id: "us.amazon.nova-pro-v1:0", label: "Nova Pro", price: { input: 0.8, output: 3.2 } },
  { id: "us.anthropic.claude-haiku-4-5-20251001-v1:0", label: "Claude Haiku 4.5", price: { input: 1, output: 5 } },
];

type Model = (typeof MODELS)[number];
type Budget = { spent: () => number; add: (usd: number) => number; cap: number };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs `task` for each item one after another. The spike must stay sequential: the account
 * quota is low and the spend cap is checked between calls.
 */
function inSequence<T>(items: readonly T[], task: (item: T) => Promise<void>): Promise<void> {
  return items.reduce((previous, item) => previous.then(() => task(item)), Promise.resolve());
}

const pause = (ms: number) => (ms ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

function estimateCost(models: Model[], runs: number): number {
  // Rough estimate: ~650 input and ~250 output tokens per call, with one retry in ten.
  const calls = SAMPLES.length * runs;
  return models.reduce((sum, m) => sum + (calls * 1.1 * (650 * m.price.input + 250 * m.price.output)) / 1e6, 0);
}

/** One cheap call to see whether the model is reachable. Returns an error text or null. */
async function probe(metered: MeteredClient): Promise<string | null> {
  try {
    await metered.complete({ system: "Reply briefly.", prompt: "Say OK.", maxTokens: 10 });
    return null;
  } catch (error) {
    return errorText(error);
  }
}

async function gradeOne(
  metered: MeteredClient,
  sample: Sample,
  run: number,
  results: RunResult[],
  errors: string[],
): Promise<void> {
  const { system, prompt } = gradingPrompt(sample);
  try {
    const res = await generateValidated(metered, {
      system,
      prompt,
      schemaName: "interview_grade",
      schema: gradeSchema,
      maxTokens: 800,
    });
    results.push({ sampleId: sample.id, quality: sample.quality, run, score: res.value.score, attempts: res.attempts });
  } catch (error) {
    const message = errorText(error);
    errors.push(`${sample.id}#${run}: ${message}`);
    results.push({ sampleId: sample.id, quality: sample.quality, run, score: null, attempts: 2 });
    if (message.startsWith("Spend cap")) throw error;
  }
}

async function runModel(model: Model, region: string, runs: number, delayMs: number, budget: Budget) {
  const bedrock = new BedrockClient(model.id, region);
  const metered = new MeteredClient(bedrock, model.price, budget);
  const probeError = await probe(metered);
  if (probeError) return { skipped: probeError };
  metered.calls.length = 0; // keep the probe out of latency stats (its cost is still in `spent`)

  const results: RunResult[] = [];
  const errors: string[] = [];
  const runNumbers = Array.from({ length: runs }, (_, i) => i + 1);
  await inSequence(runNumbers, (run) =>
    inSequence(SAMPLES, async (sample) => {
      await pause(delayMs);
      await gradeOne(metered, sample, run, results, errors);
    }),
  );

  const calls = metered.calls;
  const latencies = calls.map((c) => c.latencyMs);
  const inputTokens = calls.reduce((a, c) => a + c.inputTokens, 0);
  const outputTokens = calls.reduce((a, c) => a + c.outputTokens, 0);
  const cost = calls.reduce((a, c) => a + c.costUsd, 0);
  return {
    label: model.label,
    nativeStructuredOutput: bedrock.usesNativeSchema,
    ...summarize(results),
    apiErrors: errors.filter((e) => !e.includes("failed validation")).length,
    apiCalls: calls.length,
    latencyP50Ms: Math.round(percentile(latencies, 50)),
    latencyP95Ms: Math.round(percentile(latencies, 95)),
    meanInputTokens: Math.round(inputTokens / Math.max(1, calls.length)),
    meanOutputTokens: Math.round(outputTokens / Math.max(1, calls.length)),
    costUsd: Number(cost.toFixed(5)),
    costPerGradeUsd: Number((cost / Math.max(1, results.length)).toFixed(6)),
    errors,
    results,
  };
}

function report(model: Model, summary: Awaited<ReturnType<typeof runModel>>, spent: number): void {
  if ("skipped" in summary) {
    console.log(`SKIP ${model.label}: ${summary.skipped}`);
    return;
  }
  console.log(JSON.stringify(summary, (key, value) => (key === "results" || key === "errors" ? undefined : value)));
  const { errors } = summary;
  if (errors.length) console.log(`  errors: ${errors.slice(0, 3).join(" | ")}`);
  console.log(`  total spent so far: $${spent.toFixed(4)}`);
}

async function main() {
  const runs = Number(arg("runs") ?? 2);
  const only = arg("models")?.split(",");
  const delayMs = Number(arg("delay") ?? 0); // pause between calls for accounts with low quotas
  const region = process.env.AWS_REGION || "us-east-1";
  const models = MODELS.filter((m) => !only || only.includes(m.id));

  const calls = SAMPLES.length * runs;
  console.log(
    `Models: ${models.length}, calls per model: ${calls}, estimated cost: $${estimateCost(models, runs).toFixed(3)} (cap $${SPEND_CAP_USD})`,
  );
  if (process.argv.includes("--dry")) return;

  let spent = 0;
  const budget: Budget = { spent: () => spent, add: (u) => (spent += u), cap: SPEND_CAP_USD };
  const output: Record<string, unknown> = {};

  await inSequence(models, async (model) => {
    const summary = await runModel(model, region, runs, delayMs, budget);
    output[model.id] = "skipped" in summary ? { label: model.label, skipped: summary.skipped } : summary;
    report(model, summary, spent);
  });

  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/spike-results.json", JSON.stringify({ totalSpentUsd: spent, output }, null, 2));
  console.log(`Total spent: $${spent.toFixed(4)}. Raw results in .local/spike-results.json`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
