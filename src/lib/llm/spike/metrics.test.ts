import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { LLMClient } from "../types";
import {
  MeteredClient,
  SpendCapError,
  bandDistance,
  costUsd,
  gradeSchema,
  inBand,
  percentile,
  summarize,
  type RunResult,
} from "./metrics";
import { SAMPLES } from "./samples";

describe("spike samples", () => {
  it("has 12 unique samples across 3 kinds and 3 qualities", () => {
    expect(SAMPLES).toHaveLength(12);
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(12);
    expect(new Set(SAMPLES.map((s) => s.kind)).size).toBe(3);
    expect(new Set(SAMPLES.map((s) => s.quality)).size).toBe(3);
  });
});

describe("grade schema", () => {
  it("emits no keywords Bedrock rejects", () => {
    const json = JSON.stringify(z.toJSONSchema(gradeSchema));
    for (const bad of ["minimum", "maximum", "minLength", "maxLength", "multipleOf"]) {
      expect(json).not.toContain(`"${bad}"`);
    }
    expect(json).toContain('"additionalProperties":false');
  });

  it("enforces bounds after parsing", () => {
    expect(gradeSchema.safeParse({ score: 11, strengths: [], gaps: [] }).success).toBe(false);
    expect(gradeSchema.safeParse({ score: 5.5, strengths: [], gaps: [] }).success).toBe(false);
    expect(gradeSchema.safeParse({ score: 5, strengths: Array.from({ length: 9 }, () => "x"), gaps: [] }).success).toBe(false);
    expect(gradeSchema.safeParse({ score: 5, strengths: ["a"], gaps: ["b"] }).success).toBe(true);
  });
});

describe("scoring helpers", () => {
  it("computes cost from per-million prices", () => {
    expect(costUsd({ input: 1, output: 5 }, 1_000_000, 200_000)).toBeCloseTo(2);
  });

  it("checks bands and distances", () => {
    expect(inBand("good", 7)).toBe(true);
    expect(inBand("weak", 4)).toBe(false);
    expect(bandDistance("mediocre", 2)).toBe(2);
    expect(bandDistance("mediocre", 9)).toBe(3);
    expect(bandDistance("mediocre", 5)).toBe(0);
  });

  it("computes percentiles", () => {
    expect(percentile([], 95)).toBe(0);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50)).toBe(5);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
  });

  it("summarizes failures, band hits and spread", () => {
    const results: RunResult[] = [
      { sampleId: "a", quality: "good", run: 1, score: 8, attempts: 1 },
      { sampleId: "a", quality: "good", run: 2, score: 6, attempts: 2 },
      { sampleId: "b", quality: "weak", run: 1, score: null, attempts: 2 },
      { sampleId: "b", quality: "weak", run: 2, score: 1, attempts: 1 },
    ];
    const s = summarize(results);
    expect(s.schemaFailures).toBe(1);
    expect(s.retried).toBe(1);
    expect(s.inBandRate).toBeCloseTo(2 / 3);
    expect(s.meanSpread).toBe(2);
    expect(s.maxSpread).toBe(2);
  });

  it("handles no scored runs", () => {
    const s = summarize([{ sampleId: "a", quality: "good", run: 1, score: null, attempts: 2 }]);
    expect(s.inBandRate).toBe(0);
    expect(s.maxSpread).toBe(0);
  });
});

describe("MeteredClient", () => {
  const inner: LLMClient = { complete: async () => ({ text: "{}", inputTokens: 1000, outputTokens: 500 }) };

  it("records calls and stops at the cap", async () => {
    let spent = 0;
    const budget = { spent: () => spent, add: (u: number) => (spent += u), cap: 0.002 };
    const client = new MeteredClient(inner, { input: 1000, output: 1000 }, budget);
    const req = { system: "s", prompt: "p", maxTokens: 10 };
    await client.complete(req); // costs 1.5
    expect(client.calls).toHaveLength(1);
    expect(client.calls[0].costUsd).toBeCloseTo(1.5);
    await expect(client.complete(req)).rejects.toBeInstanceOf(SpendCapError);
  });
});
