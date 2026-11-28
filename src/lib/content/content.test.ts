import { describe, expect, it } from "vitest";
import { INTERVIEW_TYPES } from "@/lib/game/types";
import { ALL_TOPICS, getQuestion, getTopic, topicsForType } from "./index";
import { CODE_PROBLEMS, problemsForTopic } from "./problems";
import { DESIGN_ATTRIBUTION, DESIGN_PROBLEMS } from "./design";
import { runTests } from "@/lib/code-runner/run-tests";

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

  it("gives every quiz topic enough questions at each level for a scout", () => {
    for (const topic of ALL_TOPICS.filter((t) => t.kind === "quiz")) {
      expect(topic.questions).toHaveLength(6);
      for (const level of [1, 2, 3]) expect(topic.questions.filter((q) => q.level === level)).toHaveLength(2);
    }
  });

  it("looks things up by id", () => {
    expect(getTopic("beh-star")?.name).toBe("The STAR Method");
    expect(getTopic("nope")).toBeUndefined();
    expect(getQuestion("bs-1")?.level).toBe(1);
    expect(getQuestion("nope")).toBeUndefined();
  });
});

describe("code problems", () => {
  it("belongs to code topics", () => {
    for (const p of CODE_PROBLEMS) expect(getTopic(p.topicId)?.kind).toBe("code");
    expect(problemsForTopic("algo-duel").length).toBeGreaterThan(0);
    expect(problemsForTopic("live-build").length).toBeGreaterThan(0);
  });

  it("starters fail and reference solutions pass every test", () => {
    const solutions: Record<string, string> = {
      "two-sum": "function twoSum(n,t){const m=new Map();for(let i=0;i<n.length;i++){if(m.has(t-n[i]))return [m.get(t-n[i]),i];m.set(n[i],i);}}",
      "valid-parentheses": "function isValid(s){const st=[];const p={')':'(',']':'[','}':'{'};for(const c of s){if(p[c]){if(st.pop()!==p[c])return false;}else st.push(c);}return st.length===0;}",
      "best-time": "function maxProfit(p){let lo=Infinity,best=0;for(const x of p){lo=Math.min(lo,x);best=Math.max(best,x-lo);}return best;}",
      slugify: "function slugify(t){return t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}",
      chunk: "function chunk(a,s){if(s<1)return [];const o=[];for(let i=0;i<a.length;i+=s)o.push(a.slice(i,i+s));return o;}",
    };
    for (const p of CODE_PROBLEMS) {
      const starter = runTests(p.starter, p.functionName, p.tests);
      expect(starter.passed).toBeLessThan(starter.total);
      const solved = runTests(solutions[p.id], p.functionName, p.tests);
      expect(solved).toMatchObject({ compileError: null, passed: p.tests.length });
      expect(p.tests.some((t) => t.hidden)).toBe(true);
    }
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
