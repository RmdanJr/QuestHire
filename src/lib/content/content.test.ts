import { describe, expect, it } from "vitest";
import { INTERVIEW_TYPES } from "@/lib/game/types";
import { ALL_TOPICS, getQuestion, getTopic, topicsForType } from "./index";
import { DESIGN_ATTRIBUTION, DESIGN_PROBLEMS } from "./design";

describe("content bank", () => {
  it("has topics for every interview type", () => {
    for (const type of INTERVIEW_TYPES) expect(topicsForType(type).length).toBeGreaterThanOrEqual(3);
  });

  it("has unique ids and well-formed questions", () => {
    const ids = ALL_TOPICS.flatMap((t) => t.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(ALL_TOPICS.map((t) => t.id)).size).toBe(ALL_TOPICS.length);
    for (const topic of ALL_TOPICS) {
      expect(topic.lore.length).toBeGreaterThanOrEqual(3);
      for (const q of topic.questions) {
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(4);
        expect(q.explanation.length).toBeGreaterThan(0);
      }
    }
  });

  it("gives every quiz room 15 questions, 5 per level, so a full pass never repeats", () => {
    for (const topic of ALL_TOPICS.filter((t) => t.kind === "quiz")) {
      expect(topic.questions).toHaveLength(15);
      for (const level of [1, 2, 3]) expect(topic.questions.filter((q) => q.level === level)).toHaveLength(5);
    }
  });

  it("has unique prompts and spreads the right answer across positions", () => {
    const prompts = ALL_TOPICS.flatMap((t) => t.questions.map((q) => q.prompt));
    expect(new Set(prompts).size).toBe(prompts.length);
    const counts = [0, 1, 2, 3].map((p) => ALL_TOPICS.flatMap((t) => t.questions).filter((q) => q.answer === p).length);
    for (const n of counts) expect(n).toBeGreaterThan(prompts.length / 8);
  });

  it("looks things up by id", () => {
    expect(getTopic("beh-star")?.name).toBe("The STAR Method");
    expect(getTopic("nope")).toBeUndefined();
    expect(getQuestion("bs-1")?.level).toBe(1);
    expect(getQuestion("nope")).toBeUndefined();
  });
});

describe("design problems", () => {
  it("has four stages each with key points, and visible attribution data", () => {
    expect(DESIGN_PROBLEMS.length).toBeGreaterThanOrEqual(3);
    for (const p of DESIGN_PROBLEMS) {
      expect(p.stages).toHaveLength(4);
      for (const s of p.stages) expect(s.keyPoints.length).toBeGreaterThanOrEqual(3);
    }
    expect(DESIGN_ATTRIBUTION).toMatchObject({ license: "CC BY 4.0" });
    expect(DESIGN_ATTRIBUTION.url).toMatch(/donnemartin/);
  });
});
