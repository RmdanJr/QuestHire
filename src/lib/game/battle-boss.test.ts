import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ALL_TOPICS, topicsForType } from "@/lib/content";
import { answer, currentQuestion, ratio, startBattle } from "./battle";
import { BOSS_LENGTH, composeBoss } from "./boss";

const questions = topicsForType("screen")[0].questions;

describe("battle", () => {
  it("never lets hp go below zero or above max, and ends when hp hits zero or questions run out", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 3 }), { maxLength: 12 }), fc.integer({ min: 1, max: 5 }), (choices, maxHp) => {
        let s = startBattle(questions, maxHp);
        for (const c of choices) {
          s = answer(s, c);
          expect(s.hp).toBeGreaterThanOrEqual(0);
          expect(s.hp).toBeLessThanOrEqual(maxHp);
          if (s.status !== "fighting") break;
        }
        if (s.hp === 0) expect(s.status).toBe("lost");
        if (s.status === "won") expect(s.index).toBe(questions.length);
        expect(s.correct + s.missed.length).toBe(s.log.length);
      }),
    );
  });

  it("answering every question right wins with full candles and increasing xp", () => {
    let s = startBattle(questions, 3);
    let lastXp = 0;
    while (s.status === "fighting") {
      s = answer(s, currentQuestion(s)!.answer);
      expect(s.xp).toBeGreaterThan(lastXp);
      lastXp = s.xp;
    }
    expect(s).toMatchObject({ status: "won", hp: 3, combo: questions.length });
    expect(ratio(s)).toBe(1);
  });

  it("snuffs a candle on a wrong answer, resets the combo and records the miss", () => {
    const s0 = startBattle(questions, 3);
    const q = currentQuestion(s0)!;
    const s1 = answer(s0, (q.answer + 1) % 4);
    expect(s1.hp).toBe(2);
    expect(s1.combo).toBe(0);
    expect(s1.missed).toEqual([q.id]);
  });

  it("ignores answers after the fight is over and handles empty fights", () => {
    const done = startBattle([], 3);
    expect(done.status).toBe("won");
    expect(answer(done, 0)).toBe(done);
    expect(ratio(done)).toBe(0);
  });
});

describe("composeBoss", () => {
  const pools = ALL_TOPICS.filter((t) => t.type === "behavioral").map((t, i) => ({ topicId: t.id, weight: 1 + i, questions: t.questions }));

  it("returns unique questions, at most the requested length, and never more than exist", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 30 }), (readiness, length) => {
        const boss = composeBoss(pools, readiness, length);
        const ids = boss.map((b) => b.question.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(boss.length).toBeLessThanOrEqual(length);
        expect(boss).toHaveLength(Math.min(length, pools.reduce((n, p) => n + p.questions.length, 0)));
      }),
    );
  });

  it("covers every topic and gives the heaviest topic the most questions", () => {
    const boss = composeBoss(pools, 40, BOSS_LENGTH);
    const counts = new Map<string, number>();
    for (const b of boss) counts.set(b.topicId, (counts.get(b.topicId) ?? 0) + 1);
    expect([...counts.keys()].sort()).toEqual(pools.map((p) => p.topicId).sort());
    const heaviest = pools[pools.length - 1].topicId;
    expect(counts.get(heaviest)).toBe(Math.max(...counts.values()));
  });

  it("asks harder questions first when the player is ready", () => {
    const first = (r: number) => composeBoss(pools.slice(0, 1), r, 1)[0].question.level;
    expect(first(90)).toBe(3);
    expect(first(10)).toBe(1);
  });

  it("asks questions the player has not seen in that room first", () => {
    const pool = pools[0];
    const seen = pool.questions.slice(0, 10).map((q) => q.id);
    const boss = composeBoss([{ ...pool, seen }], 90, 5);
    expect(boss.every((b) => !seen.includes(b.question.id))).toBe(true);
  });

  it("copes with no pools", () => {
    expect(composeBoss([], 50)).toEqual([]);
  });
});
