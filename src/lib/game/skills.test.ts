import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { defaultInterviewDate, extractSkills, isInterviewType, parseInterviewEmail } from "./skills";
import { gradeStage } from "./design-grade";

describe("extractSkills", () => {
  it("finds whole-word skills and ignores substrings", () => {
    expect(extractSkills("I write TypeScript and Go, built on AWS with CI/CD and C++")).toEqual(
      expect.arrayContaining(["TypeScript", "Go", "AWS", "CI/CD", "C++"]),
    );
    expect(extractSkills("good ago category")).toEqual([]);
    expect(extractSkills("javascripty")).toEqual([]);
  });
});

describe("parseInterviewEmail", () => {
  const today = "2026-11-28";
  it("reads company, date and type", () => {
    const r = parseInterviewEmail("Hi, we would like to invite you to a system design interview at Globex Corp on December 5, 2026.", today);
    expect(r).toEqual({ company: "Globex Corp", date: "2026-12-05", type: "system-design" });
  });
  it("accepts iso dates, rolls past dates without a year into next year, and rejects invalid ones", () => {
    expect(parseInterviewEmail("on 2026-12-09", today).date).toBe("2026-12-09");
    expect(parseInterviewEmail("on Jan 5", today).date).toBe("2027-01-05");
    expect(parseInterviewEmail("on Feb 31, 2026", today).date).toBeNull();
    expect(parseInterviewEmail("on 2026-02-30", today).date).toBeNull();
  });
  it("detects every interview type and returns nulls when nothing matches", () => {
    const t = (s: string) => parseInterviewEmail(s, today).type;
    expect(t("a live coding session")).toBe("live-coding");
    expect(t("algorithms round")).toBe("algorithmic");
    expect(t("a behavioral chat")).toBe("behavioral");
    expect(t("a call with our recruiter")).toBe("screen");
    expect(parseInterviewEmail("hello", today)).toEqual({ company: null, date: null, type: null });
  });
  it("defaults the date to six days ahead and validates type strings", () => {
    expect(defaultInterviewDate(today)).toBe(addDays(today, 6));
    expect(isInterviewType("screen")).toBe(true);
    expect(isInterviewType("nope")).toBe(false);
  });
});

describe("gradeStage", () => {
  const points = [
    { label: "A", any: ["alpha"] },
    { label: "B", any: ["beta", "bravo"] },
    { label: "C", any: ["gamma"] },
  ];
  it("passes at 60 percent and lists missed points", () => {
    const hit = gradeStage("We use ALPHA and Bravo.", points);
    expect(hit).toMatchObject({ hit: ["A", "B"], missed: ["C"], passed: true });
    expect(gradeStage("alpha only", points).passed).toBe(false);
    expect(gradeStage("anything", []).ratio).toBe(0);
  });
});
