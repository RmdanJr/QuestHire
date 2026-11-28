import { describe, expect, it } from "vitest";
import { getTopic } from "@/lib/content";
import { CODE_PROBLEMS, problemsForTopic } from "@/lib/content/problems";
import { runHarness } from "./run-harness";

describe("code problems", () => {
  it("belongs to code topics", async () => {
    for (const p of CODE_PROBLEMS) expect(getTopic(p.topicId)?.kind).toBe("code");
    expect(problemsForTopic("algo-duel").length).toBeGreaterThan(0);
    expect(problemsForTopic("live-build").length).toBeGreaterThan(0);
  });

  it("starters fail and reference solutions pass every test", async () => {
    const solutions: Record<string, string> = {
      "two-sum": "function twoSum(n,t){const m=new Map();for(let i=0;i<n.length;i++){if(m.has(t-n[i]))return [m.get(t-n[i]),i];m.set(n[i],i);}}",
      "valid-parentheses": "function isValid(s){const st=[];const p={')':'(',']':'[','}':'{'};for(const c of s){if(p[c]){if(st.pop()!==p[c])return false;}else st.push(c);}return st.length===0;}",
      "best-time": "function maxProfit(p){let lo=Infinity,best=0;for(const x of p){lo=Math.min(lo,x);best=Math.max(best,x-lo);}return best;}",
      slugify: "function slugify(t){return t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}",
      chunk: "function chunk(a,s){if(s<1)return [];const o=[];for(let i=0;i<a.length;i+=s)o.push(a.slice(i,i+s));return o;}",
    };
    for (const p of CODE_PROBLEMS) {
      const starter = await runHarness(p.starter, p.functionName, p.tests);
      expect(starter.passed).toBeLessThan(starter.total);
      const solved = await runHarness(solutions[p.id], p.functionName, p.tests);
      expect(solved).toMatchObject({ compileError: null, passed: p.tests.length });
      expect(p.tests.some((t) => t.hidden)).toBe(true);
    }
  });
});

