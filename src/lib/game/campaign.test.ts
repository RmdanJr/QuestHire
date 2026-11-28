import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { INTERVIEW_TYPES } from "./types";
import { topicsForType } from "@/lib/content";
import { answer, currentQuestion, startBattle } from "./battle";
import {
  battleQuestions, bossUnlocked, checkQuestions, completeScout, createCampaign, daysLeft, finishBattle,
  finishBoss, finishCheck, finishLore, finishProject, finishReview, orderedTopics, roomStatus,
} from "./campaign";
import { improvementReport } from "./report";
import { topicWeight } from "./weights";

const base = { id: "c1", company: " Acme ", role: "Engineer", jdText: "", skills: [] as string[], today: "2026-11-28" };
const make = (type: (typeof INTERVIEW_TYPES)[number] = "behavioral", days = 6) =>
  createCampaign({ ...base, type, interviewDate: `2026-12-${String(4 + (days - 6)).padStart(2, "0")}` });

function win(c: ReturnType<typeof make>, topicId: string, qs = topicsForType("behavioral")[0].questions) {
  let b = startBattle(qs, 3);
  while (b.status === "fighting") b = answer(b, currentQuestion(b)!.answer);
  return b;
}

describe("createCampaign", () => {
  it("creates a plan with every topic for every interview type", () => {
    for (const type of INTERVIEW_TYPES) {
      const c = createCampaign({ ...base, type, interviewDate: "2026-12-04" });
      expect(c.topics).toHaveLength(topicsForType(type).length);
      expect(orderedTopics(c)).toHaveLength(c.topics.length);
      expect(c.company).toBe("Acme");
      expect(daysLeft(c, base.today)).toBe(6);
    }
  });

  it("starts quiz rooms at scout and code/design rooms at battle", () => {
    const c = createCampaign({ ...base, type: "algorithmic", interviewDate: "2026-12-04" });
    expect(c.topics.find((t) => t.id === "algo-duel")!.stage).toBe("battle");
    expect(c.topics.find((t) => t.id === "algo-hashing")!.stage).toBe("scout");
  });

  it("handles an interview date in the past", () => {
    const c = createCampaign({ ...base, type: "screen", interviewDate: "2026-11-01" });
    expect(daysLeft(c, base.today)).toBe(0);
    expect(c.plan.length).toBeGreaterThan(0);
  });
});

describe("rooms", () => {
  it("opens only the first uncleared room and unlocks the boss once all are cleared", () => {
    let c = make();
    const order = orderedTopics(c).map((t) => t.id);
    expect(roomStatus(c, order[0])).toBe("open");
    expect(roomStatus(c, order[1])).toBe("locked");
    expect(roomStatus(c, "missing")).toBe("locked");
    expect(bossUnlocked(c)).toBe(false);
    for (const id of order) c = finishProject(c, id, 1, true, base.today);
    expect(order.every((id) => roomStatus(c, id) === "cleared")).toBe(true);
    expect(bossUnlocked(c)).toBe(true);
  });
});

describe("topic loop", () => {
  it("sends a perfect scout straight to battle and an imperfect one to lore", () => {
    const c = make();
    const id = orderedTopics(c)[0].id;
    const perfect = completeScout(c, id, { level: 3, perfect: true, gaps: [], mastery: 60, missed: [] }, 40, base.today);
    expect(perfect.topics.find((t) => t.id === id)).toMatchObject({ stage: "battle", mastery: 60 });
    expect(perfect.xp).toBe(40);
    expect(perfect.streak.count).toBe(1);
    const gappy = completeScout(c, id, { level: 1, perfect: false, gaps: [2], mastery: 20, missed: ["bs-3"] }, 0, base.today);
    expect(gappy.topics.find((t) => t.id === id)!.stage).toBe("lore");
    expect(gappy.missed).toEqual(["bs-3"]);
    expect(finishLore(gappy, id).topics.find((t) => t.id === id)!.stage).toBe("battle");
  });

  it("walks battle, check and clear, and keeps missed ids unique", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    c = completeScout(c, id, { level: 3, perfect: true, gaps: [], mastery: 40, missed: [] }, 0, base.today);
    const w = win(c, id);
    c = finishBattle(c, id, w, base.today);
    expect(c.topics.find((t) => t.id === id)!.stage).toBe("check");
    c = finishCheck(c, id, win(c, id), base.today);
    expect(c.topics.find((t) => t.id === id)!.stage).toBe("cleared");
    expect(c.topics.find((t) => t.id === id)!.mastery).toBeGreaterThanOrEqual(70);
  });

  it("stays in battle after a loss without raising mastery", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    const qs = topicsForType("behavioral")[0].questions;
    let b = startBattle(qs, 1);
    b = answer(b, (currentQuestion(b)!.answer + 1) % 4);
    expect(b.status).toBe("lost");
    c = finishBattle(c, id, b, base.today);
    expect(c.topics.find((t) => t.id === id)).toMatchObject({ stage: "battle", mastery: 0 });
    expect(c.missed).toHaveLength(1);
    c = finishCheck(c, id, b, base.today);
    expect(c.topics.find((t) => t.id === id)!.stage).toBe("battle");
  });

  it("ignores unknown topic ids", () => {
    const c = make();
    const b = win(c, "x");
    expect(finishBattle(c, "x", b, base.today)).toBe(c);
    expect(finishCheck(c, "x", b, base.today)).toBe(c);
    expect(finishProject(c, "x", 1, true, base.today)).toBe(c);
  });

  it("scores projects: partial score keeps the room open, full score clears it", () => {
    const c = make();
    const id = orderedTopics(c)[0].id;
    const partial = finishProject(c, id, 0.5, false, base.today);
    expect(partial.topics.find((t) => t.id === id)).toMatchObject({ stage: "battle", mastery: 50 });
    const full = finishProject(partial, id, 1, true, base.today);
    expect(full.topics.find((t) => t.id === id)).toMatchObject({ stage: "cleared", mastery: 100 });
  });

  it("selects battle and check questions", () => {
    const qs = topicsForType("behavioral")[0].questions;
    const picked = battleQuestions(qs, [3]);
    expect(picked).toHaveLength(5);
    expect(picked[0].level).toBe(3);
    expect(checkQuestions(qs).every((q) => q.level >= 2)).toBe(true);
    expect(checkQuestions(qs)).toHaveLength(3);
  });

  it("records the boss result and builds an improvement report, weakest first", () => {
    let c = make();
    const report = {
      won: false, correct: 4, total: 8, finishedOn: base.today,
      perTopic: [
        { topicId: "beh-star", correct: 3, total: 3 },
        { topicId: "beh-teamwork", correct: 0, total: 3 },
        { topicId: "beh-growth", correct: 2, total: 2 },
        { topicId: "unknown", correct: 0, total: 0 },
      ],
    };
    c = finishBoss(c, report, 30, ["bs-1"], base.today);
    expect(c.boss).toBe(report);
    expect(c.xp).toBe(30);
    const lines = improvementReport(report);
    expect(lines[0].percent).toBe(0);
    expect(lines.find((l) => l.topicId === "beh-teamwork")!.advice).toMatch(/Replay/);
    expect(lines.find((l) => l.topicId === "beh-star")!.advice).toMatch(/sharp/);
    expect(improvementReport({ ...report, perTopic: [{ topicId: "beh-star", correct: 1, total: 2 }] })[0].advice).toMatch(/review chamber/);
  });
});

describe("topicWeight", () => {
  const topic = topicsForType("system-design")[1];
  it("is always in [0.2, 6]", () => {
    fc.assert(
      fc.property(fc.string(), fc.array(fc.string(), { maxLength: 6 }), (jd, skills) => {
        const w = topicWeight(topic, jd, skills);
        expect(w).toBeGreaterThanOrEqual(0.2);
        expect(w).toBeLessThanOrEqual(6);
      }),
    );
  });
  it("rises with job description hits and falls with resume hits", () => {
    expect(topicWeight(topic, "needs redis and postgres", [])).toBeGreaterThan(topicWeight(topic, "", []));
    expect(topicWeight(topic, "needs redis", ["Redis"])).toBeLessThan(topicWeight(topic, "needs redis", []));
  });
});

describe("review chamber", () => {
  it("removes questions answered right and keeps the ones still missed", () => {
    const qs = topicsForType("behavioral")[0].questions.slice(0, 2);
    const c0 = { ...make(), missed: [qs[0].id, qs[1].id, "other"] };
    let b = startBattle(qs, 3);
    b = answer(b, qs[0].answer);
    b = answer(b, (qs[1].answer + 1) % 4);
    const c1 = finishReview(c0, b, base.today);
    expect(c1.missed.sort()).toEqual([qs[1].id, "other"].sort());
    expect(c1.xp).toBe(b.xp);
    expect(c1.streak.count).toBe(1);
  });
});
