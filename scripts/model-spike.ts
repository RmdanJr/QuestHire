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
import { SAMPLES } from "../src/lib/llm/spike/samples";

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

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const runs = Number(arg("runs") ?? 2);
  const only = arg("models")?.split(",");
  const dry = process.argv.includes("--dry");
  const delayMs = Number(arg("delay") ?? 0); // pause between calls for accounts with low quotas
  const region = process.env.AWS_REGION || "us-east-1";
  const models = MODELS.filter((m) => !only || only.includes(m.id));

  // Rough estimate: ~650 input and ~250 output tokens per call, with one retry in ten.
  const calls = SAMPLES.length * runs;
  const estimate = models.reduce((sum, m) => sum + ((calls * 1.1 * (650 * m.price.input + 250 * m.price.output)) / 1e6), 0);
  console.log(`Models: ${models.length}, calls per model: ${calls}, estimated cost: $${estimate.toFixed(3)} (cap $${SPEND_CAP_USD})`);
  if (dry) return;

  let spent = 0;
  const budget = { spent: () => spent, add: (u: number) => (spent += u), cap: SPEND_CAP_USD };
  const output: Record<string, unknown> = {};

  for (const model of models) {
    const bedrock = new BedrockClient(model.id, region);
    const metered = new MeteredClient(bedrock, model.price, budget);
    try {
      await metered.complete({ system: "Reply briefly.", prompt: "Say OK.", maxTokens: 10 });
    } catch (error) {
      console.log(`SKIP ${model.label}: ${error instanceof Error ? error.message : error}`);
      output[model.id] = { label: model.label, skipped: String(error) };
      continue;
    }
    metered.calls.length = 0; // keep the probe out of latency stats (its cost is still in `spent`)
    const results: RunResult[] = [];
    const errors: string[] = [];
    for (let run = 1; run <= runs; run++) {
      for (const sample of SAMPLES) {
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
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
          const message = error instanceof Error ? error.message : String(error);
          errors.push(`${sample.id}#${run}: ${message}`);
          results.push({ sampleId: sample.id, quality: sample.quality, run, score: null, attempts: 2 });
          if (message.startsWith("Spend cap")) throw error;
        }
      }
    }
    const latencies = metered.calls.map((c) => c.latencyMs);
    const inputTokens = metered.calls.reduce((a, c) => a + c.inputTokens, 0);
    const outputTokens = metered.calls.reduce((a, c) => a + c.outputTokens, 0);
    const cost = metered.calls.reduce((a, c) => a + c.costUsd, 0);
    const apiErrors = errors.filter((e) => !e.includes("failed validation")).length;
    const summary = {
      label: model.label,
      nativeStructuredOutput: bedrock.usesNativeSchema,
      ...summarize(results),
      apiErrors,
      apiCalls: metered.calls.length,
      latencyP50Ms: Math.round(percentile(latencies, 50)),
      latencyP95Ms: Math.round(percentile(latencies, 95)),
      meanInputTokens: Math.round(inputTokens / Math.max(1, metered.calls.length)),
      meanOutputTokens: Math.round(outputTokens / Math.max(1, metered.calls.length)),
      costUsd: Number(cost.toFixed(5)),
      costPerGradeUsd: Number((cost / Math.max(1, results.length)).toFixed(6)),
      errors,
      results,
    };
    output[model.id] = summary;
    const { results: _omit, errors: _errs, ...short } = summary;
    console.log(JSON.stringify(short));
    if (errors.length) console.log(`  errors: ${errors.slice(0, 3).join(" | ")}`);
    console.log(`  total spent so far: $${spent.toFixed(4)}`);
  }

  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/spike-results.json", JSON.stringify({ totalSpentUsd: spent, output }, null, 2));
  console.log(`Total spent: $${spent.toFixed(4)}. Raw results in .local/spike-results.json`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
