import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { topicsForType } from "@/lib/content";
import {
  SCOUT_LENGTH, answerScout, isScoutDone, nextLevel, pickScoutQuestion, scoutResult, startScout,
} from "./staircase";
import type { Level } from "./types";

const pool = topicsForType("behavioral")[0].questions;
const levelArb = fc.constantFrom<Level>(1, 2, 3);

describe("scout staircase", () => {
  it("moves up on a right answer and down on a wrong one, within 1..3", () => {
    fc.assert(
      fc.property(levelArb, fc.boolean(), (level, correct) => {
        const next = nextLevel(level, correct);
        expect(next).toBeGreaterThanOrEqual(1);
        expect(next).toBeLessThanOrEqual(3);
        if (correct) expect(next).toBeGreaterThanOrEqual(level);
        else expect(next).toBeLessThanOrEqual(level);
      }),
    );
  });

  it("asks five distinct questions then stops, whatever the answers", () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 5, maxLength: 5 }), (answers) => {
        let state = startScout();
        const seen = new Set<string>();
        for (const correct of answers) {
          expect(isScoutDone(state, pool)).toBe(false);
          const q = pickScoutQuestion(state, pool)!;
          expect(seen.has(q.id)).toBe(false);
          seen.add(q.id);
          state = answerScout(state, q, correct);
        }
        expect(isScoutDone(state, pool)).toBe(true);
        expect(state.answers).toHaveLength(SCOUT_LENGTH);
        const result = scoutResult(state);
        expect(result.mastery).toBeGreaterThanOrEqual(0);
        expect(result.mastery).toBeLessThanOrEqual(100);
        expect(result.perfect).toBe(answers.every(Boolean));
      }),
    );
  });

  it("returns null when the pool is exhausted", () => {
    let state = startScout();
    for (const q of pool) state = answerScout(state, q, true);
    expect(pickScoutQuestion(state, pool)).toBeNull();
  });

  it("reports empty results safely", () => {
    expect(scoutResult(startScout())).toMatchObject({ perfect: false, gaps: [] });
  });
});
