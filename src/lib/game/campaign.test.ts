import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { INTERVIEW_TYPES, type Campaign, type Question, type TopicDef } from "./types";
import { ALL_TOPICS, getTopic, topicsForType } from "@/lib/content";
import { answerScout, pickScoutQuestion, scoutResult, startScout } from "./staircase";
import { answer, currentQuestion, startBattle, type BattleState } from "./battle";
import {
  availableTopics, battleQuestions, bossPools, bossUnlocked, checkQuestions, completeScout, createCampaign, daysLeft, finishBattle,
  finishBoss, finishCheck, finishLore, finishProject, finishReview, isPlanned, orderedTopics, roomStatus, syncWithContent,
} from "./campaign";
import { buyBossCandle, CANDLE_PRICE, oilSource, rewardSolve } from "./oil";
import { campaignReadiness, readiness } from "./readiness";
import { improvementReport } from "./report";
import { DEFAULT_MINUTES_PER_DAY, planOrder, topicMinutes } from "./scheduler";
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
    const perfect = completeScout(c, id, { level: 3, perfect: true, gaps: [], mastery: 60, missed: [], asked: ["bs-1", "bs-2"] }, 40, base.today);
    expect(perfect.topics.find((t) => t.id === id)).toMatchObject({ stage: "battle", mastery: 60 });
    expect(perfect.xp).toBe(40);
    expect(perfect.streak.count).toBe(1);
    const gappy = completeScout(c, id, { level: 1, perfect: false, gaps: [2], mastery: 20, missed: ["bs-3"], asked: ["bs-3"] }, 0, base.today);
    expect(gappy.topics.find((t) => t.id === id)!.stage).toBe("lore");
    expect(gappy.missed).toEqual(["bs-3"]);
    expect(finishLore(gappy, id).topics.find((t) => t.id === id)!.stage).toBe("battle");
  });

  it("walks battle, check and clear, and keeps missed ids unique", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    c = completeScout(c, id, { level: 3, perfect: true, gaps: [], mastery: 40, missed: [], asked: [] }, 0, base.today);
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

describe("no repeated questions within a room", () => {
  const quizTopics = ALL_TOPICS.filter((t) => t.kind === "quiz");

  it("scout, battle and mastery check never repeat, whatever the answers", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...quizTopics),
        fc.array(fc.boolean(), { minLength: 5, maxLength: 5 }),
        (topic, answers) => {
          let scout = startScout();
          for (const correct of answers) {
            const q = pickScoutQuestion(scout, topic.questions)!;
            scout = answerScout(scout, q, correct);
          }
          const result = scoutResult(scout);
          const seen = result.asked;
          const battle = battleQuestions(topic.questions, result.gaps, seen, result.missed);
          const check = checkQuestions(topic.questions, [...seen, ...battle.map((q) => q.id)], result.missed);
          const all = [...seen, ...battle.map((q) => q.id), ...check.map((q) => q.id)];
          expect(all).toHaveLength(13);
          expect(new Set(all).size).toBe(13);
        },
      ),
    );
  });

  it("retries after a lost battle use fresh questions, then missed ones before right ones", () => {
    const qs = quizTopics[0].questions;
    const first = battleQuestions(qs, [], [], []);
    const second = battleQuestions(qs, [], first.map((q) => q.id), []);
    expect(second.some((q) => first.includes(q))).toBe(false);
    const allSeen = qs.map((q) => q.id);
    const missed = [qs[14].id];
    expect(battleQuestions(qs, [], allSeen, missed)[0].id).toBe(qs[14].id);
    expect(checkQuestions(qs, allSeen, missed)[0].id).toBe(qs[14].id);
  });

  it("records every question shown in the room's seen list", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    c = completeScout(c, id, { level: 2, perfect: false, gaps: [1], mastery: 30, missed: [], asked: ["bs-1", "bs-2"] }, 0, base.today);
    const b = win(c, id, topicsForType("behavioral")[0].questions.slice(2, 4));
    c = finishBattle(c, id, b, base.today);
    c = finishCheck(c, id, win(c, id, topicsForType("behavioral")[0].questions.slice(3, 5)), base.today);
    expect(c.topics.find((t) => t.id === id)!.seen).toEqual(["bs-1", "bs-2", "bs-3", "bs-4", "bs-5"]);
  });
});

/** Behavioral rooms are 15 minutes each, so one day at 15 minutes plans one room and leaves two outside the plan. */
const tight = () => createCampaign({ ...base, type: "behavioral", interviewDate: "2026-11-29", minutesPerDay: 15 });
const lostReport = { won: false, correct: 0, total: 1, perTopic: [], finishedOn: base.today };

/** A battle over `questions` where the i-th answer is right when `right[i]` is true. It never runs out of candles. */
function fight(questions: readonly Question[], right: readonly boolean[]): BattleState {
  let b = startBattle(questions, questions.length + 1);
  questions.forEach((q, i) => {
    b = answer(b, right[i] ? q.answer : (q.answer + 1) % 4);
  });
  return b;
}

describe("the plan in a campaign", () => {
  it("stores the daily time, plans what fits and keeps the rest available", () => {
    const c = tight();
    expect(c.minutesPerDay).toBe(15);
    expect(c.topics).toHaveLength(3);
    expect(orderedTopics(c).map((t) => t.id)).toEqual(["beh-star"]);
    expect(availableTopics(c).map((t) => t.id)).toEqual(["beh-teamwork", "beh-growth"]);
    expect(isPlanned(c, "beh-star")).toBe(true);
    expect(isPlanned(c, "beh-growth")).toBe(false);
    expect(make().minutesPerDay).toBe(DEFAULT_MINUTES_PER_DAY);
    expect(createCampaign({ ...base, type: "screen", interviewDate: "2026-12-04", minutesPerDay: Number.NaN }).minutesPerDay).toBe(DEFAULT_MINUTES_PER_DAY);
  });

  it("splits every campaign's topics into planned and available, with the plan inside the time left", () => {
    fc.assert(
      fc.property(fc.constantFrom(...INTERVIEW_TYPES), fc.integer({ min: 0, max: 20 }), fc.integer({ min: 1, max: 120 }), (type, days, daily) => {
        const interviewDate = new Date(Date.UTC(2026, 10, 28 + days)).toISOString().slice(0, 10);
        const c = createCampaign({ ...base, type, interviewDate, minutesPerDay: daily });
        const planned = orderedTopics(c).map((t) => t.id);
        const extra = availableTopics(c).map((t) => t.id);
        expect([...planned, ...extra].sort()).toEqual(c.topics.map((t) => t.id).sort());
        expect(planned.some((id) => extra.includes(id))).toBe(false);
        expect(planned.length).toBeGreaterThan(0);
        const minutes = planned.reduce((sum, id) => sum + topicMinutes(getTopic(id)!), 0);
        expect(minutes <= Math.max(1, days) * daily || planned.length === 1).toBe(true);
      }),
    );
  });

  it("opens planned rooms one at a time, leaves the others available, and opens the boss door from the plan alone", () => {
    let c = tight();
    expect(roomStatus(c, "beh-star")).toBe("open");
    expect(roomStatus(c, "beh-teamwork")).toBe("available");
    expect(bossUnlocked(c)).toBe(false);
    c = finishProject(c, "beh-star", 1, true, base.today);
    expect(roomStatus(c, "beh-star")).toBe("cleared");
    expect(bossUnlocked(c)).toBe(true);
    c = finishProject(c, "beh-growth", 1, true, base.today);
    expect(roomStatus(c, "beh-growth")).toBe("cleared");
    expect(roomStatus(c, "beh-teamwork")).toBe("available");
    expect(bossUnlocked({ ...c, plan: [] })).toBe(false);
  });

  it("draws the boss from the planned topics and counts readiness on them", () => {
    const c = tight();
    expect(bossPools(c).map((p) => p.topicId)).toEqual(["beh-star"]);
    expect(bossPools(c)[0].questions).toHaveLength(15);
    const practised = { ...c, topics: c.topics.map((t) => (t.id === "beh-star" ? { ...t, mastery: 80 } : t)) };
    expect(campaignReadiness(practised, base.today)).toBe(80);
    expect(readiness(practised.topics, base.today)).toBeLessThan(80);
    expect(campaignReadiness({ ...practised, plan: [] }, base.today)).toBe(readiness(practised.topics, base.today));
  });
});

describe("content sync", () => {
  const fakeDef = (id: string, kind: TopicDef["kind"]): TopicDef => ({
    id, type: "behavioral", kind, name: id, blurb: "", keywords: ["redis"], lore: [], questions: [],
  });

  it("returns the same campaign when the content matches", () => {
    const c = make();
    expect(syncWithContent(c, base.today)).toBe(c);
  });

  it("adds new topics outside the plan, drops removed ones and plans again when the plan empties", () => {
    const current = topicsForType("behavioral");
    fc.assert(
      fc.property(
        fc.subarray(current),
        fc.array(fc.constantFrom<TopicDef["kind"]>("quiz", "code", "design"), { maxLength: 6 }),
        fc.integer({ min: 0, max: 3 }),
        (keptDefs, newKinds, clearedCount) => {
          let c = { ...make(), jdText: "We run redis." };
          for (const t of orderedTopics(c).slice(0, clearedCount)) c = finishProject(c, t.id, 1, true, base.today);
          const defs = [...keptDefs, ...newKinds.map((kind, i) => fakeDef(`new-${i}`, kind))];
          const synced = syncWithContent(c, base.today, defs);

          expect(synced.topics.map((t) => t.id).sort()).toEqual(defs.map((d) => d.id).sort());
          for (const t of synced.topics) {
            const before = c.topics.find((x) => x.id === t.id);
            const def = defs.find((d) => d.id === t.id)!;
            if (before) expect(t).toEqual(before);
            else expect(t).toMatchObject({ mastery: 0, seen: [], stage: def.kind === "quiz" ? "scout" : "battle", weight: topicWeight(def, c.jdText, c.skills) });
          }
          const keptIds = new Set(keptDefs.map((d) => d.id));
          const stillPlanned = planOrder(c.plan).filter((id) => keptIds.has(id));
          if (stillPlanned.length > 0) expect(planOrder(synced.plan)).toEqual(stillPlanned);
          else expect(synced.plan.length > 0).toBe(defs.length > 0);
          expect(synced.plan.every((d) => d.topicIds.length > 0)).toBe(true);
          expect(syncWithContent(synced, base.today, defs)).toBe(synced);
        },
      ),
    );
  });

  it("stops a room the content no longer has from keeping the boss door shut", () => {
    let c = make();
    for (const t of orderedTopics(c)) c = finishProject(c, t.id, 1, true, base.today);
    const ghost = { ...c.topics[0], id: "ghost-room", stage: "scout" as const };
    const stale: Campaign = { ...c, topics: [...c.topics, ghost], plan: [...c.plan, { day: 6, topicIds: ["ghost-room"] }] };
    expect(bossUnlocked(stale)).toBe(false);
    expect(bossUnlocked(syncWithContent(stale, base.today))).toBe(true);
  });
});

describe("haunted questions and lantern oil in a campaign", () => {
  const qs = topicsForType("behavioral")[0].questions;
  const questionById = new Map(qs.map((q) => [q.id, q]));

  it("haunts a question missed anywhere until the review chamber beats it", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    c = finishBattle(c, id, fight(qs.slice(0, 1), [false]), base.today);
    expect(c.missed).toEqual([qs[0].id]);
    expect(c.haunts).toEqual([{ id: qs[0].id, since: base.today, misses: 1 }]);
    // A right answer in a normal fight does not lift the haunting.
    c = finishBattle(c, id, fight(qs.slice(0, 1), [true]), "2026-11-29");
    expect(c.haunts).toEqual([{ id: qs[0].id, since: base.today, misses: 1 }]);
    // Missing it again, here in the boss fight, makes it stronger.
    c = finishBoss(c, lostReport, 0, [qs[0].id], "2026-11-30");
    expect(c.haunts).toEqual([{ id: qs[0].id, since: base.today, misses: 2 }]);
  });

  it("exorcises right answers in the review chamber, pays oil once per question and strengthens wrong ones", () => {
    let c = make();
    const id = orderedTopics(c)[0].id;
    c = completeScout(c, id, { level: 1, perfect: false, gaps: [1], mastery: 10, missed: [qs[0].id, qs[1].id], asked: [qs[0].id, qs[1].id] }, 0, base.today);
    c = finishReview(c, fight(qs.slice(0, 2), [true, false]), "2026-11-29");
    expect(c.missed).toEqual([qs[1].id]);
    expect(c.haunts).toEqual([{ id: qs[1].id, since: base.today, misses: 2 }]);
    expect(c).toMatchObject({ oil: 1, oilPaid: [oilSource.exorcism(qs[0].id)] });
    // Missed and beaten again: the first question pays nothing the second time.
    c = finishBattle(c, id, fight(qs.slice(0, 1), [false]), "2026-11-30");
    c = finishReview(c, fight([qs[1], qs[0]], [true, true]), "2026-12-01");
    expect(c.missed).toEqual([]);
    expect(c.haunts).toEqual([]);
    expect(c.oil).toBe(2);
  });

  it("buys boss candles with oil, and the boss fight uses them up", () => {
    let c = rewardSolve(rewardSolve(make(), "two-sum", 3), "valid-parentheses", 3);
    c = buyBossCandle(buyBossCandle(c));
    expect(c).toMatchObject({ oil: 6 - 2 * CANDLE_PRICE, bossCandles: 2 });
    c = finishBoss(c, lostReport, 0, [], base.today);
    expect(c).toMatchObject({ bossCandles: 0, oil: 0 });
  });

  it("keeps haunting records in step with the missed list and oil above zero, whatever the player does", () => {
    const actionArb = fc.oneof(
      fc.record({ kind: fc.constant("miss" as const), picks: fc.array(fc.nat(14), { maxLength: 5 }) }),
      fc.record({ kind: fc.constant("review" as const), right: fc.array(fc.boolean(), { maxLength: 6 }) }),
      fc.record({ kind: fc.constant("solve" as const), problem: fc.constantFrom("two-sum", "chunk"), level: fc.constantFrom(1 as const, 2 as const, 3 as const) }),
      fc.record({ kind: fc.constant("buy" as const) }),
      fc.record({ kind: fc.constant("boss" as const), picks: fc.array(fc.nat(14), { maxLength: 3 }) }),
    );
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 25 }), (actions) => {
        let c = make();
        const id = orderedTopics(c)[0].id;
        for (const a of actions) {
          if (a.kind === "miss") c = completeScout(c, id, { level: 1, perfect: false, gaps: [], mastery: 0, missed: a.picks.map((i) => qs[i].id), asked: [] }, 0, base.today);
          if (a.kind === "review") {
            const due = c.missed.slice(0, 6).map((questionId) => questionById.get(questionId)!);
            c = finishReview(c, fight(due, a.right), base.today);
          }
          if (a.kind === "solve") c = rewardSolve(c, a.problem, a.level);
          if (a.kind === "buy") c = buyBossCandle(c);
          if (a.kind === "boss") c = finishBoss(c, lostReport, 0, a.picks.map((i) => qs[i].id), base.today);
          expect(c.haunts.map((h) => h.id)).toEqual(c.missed);
          expect(new Set(c.missed).size).toBe(c.missed.length);
          expect(c.oil).toBeGreaterThanOrEqual(0);
          expect(new Set(c.oilPaid).size).toBe(c.oilPaid.length);
        }
      }),
    );
  });
});
