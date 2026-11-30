import fc from "fast-check";
import { describe, expect, it } from "vitest";
import v1Save from "../../../tests/fixtures/campaign/v1-save.json";
import { getTopic } from "@/lib/content";
import { answer, currentQuestion, startBattle } from "./battle";
import { completeScout, createCampaign, finishBattle, finishBoss, orderedTopics } from "./campaign";
import { buyBossCandle, rewardSolve } from "./oil";
import { DEFAULT_MINUTES_PER_DAY } from "./scheduler";
import { loadCampaign, parseSave, saveCampaign, STORAGE_KEY } from "./storage";
import { CAMPAIGN_VERSION, INTERVIEW_TYPES, type Campaign } from "./types";

function memory(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const campaign = createCampaign({
  id: "c", company: "Acme", role: "Dev", type: "behavioral", interviewDate: "2026-12-04",
  jdText: "", skills: [], today: "2026-11-28",
});

const V2_FIELDS = ["version", "minutesPerDay", "haunts", "oil", "oilPaid", "bossCandles"] as const;

/** The same campaign as version 1 wrote it: no version and none of the fields added in version 2. */
function asV1(c: Campaign): Record<string, unknown> {
  return Object.fromEntries(Object.entries(c).filter(([key]) => !(V2_FIELDS as readonly string[]).includes(key)));
}

const load = (data: unknown) => loadCampaign(memory({ [STORAGE_KEY]: JSON.stringify(data) }));

/** Campaigns with real progress: every interview type, any daily time, scouts, lost battles, oil and candles. */
const campaignArb = fc
  .record({
    type: fc.constantFrom(...INTERVIEW_TYPES),
    days: fc.integer({ min: 0, max: 30 }),
    minutesPerDay: fc.integer({ min: 1, max: 240 }),
    wrong: fc.integer({ min: 0, max: 3 }),
    solved: fc.boolean(),
    bossFought: fc.boolean(),
  })
  .map(({ type, days, minutesPerDay, wrong, solved, bossFought }) => {
    const today = "2026-11-28";
    const interviewDate = new Date(Date.UTC(2026, 10, 28 + days)).toISOString().slice(0, 10);
    let c = createCampaign({ id: "p", company: "Initech", role: "SRE", type, interviewDate, jdText: "redis", skills: ["Go"], today, minutesPerDay });
    const first = orderedTopics(c)[0];
    const questions = getTopic(first.id)?.questions ?? [];
    if (questions.length > 0) {
      const asked = questions.slice(0, 5).map((q) => q.id);
      c = completeScout(c, first.id, { level: 2, perfect: false, gaps: [1], mastery: 40, missed: asked.slice(0, wrong), asked }, 20, today);
      let b = startBattle(questions.slice(5, 10), 3);
      while (b.status === "fighting") b = answer(b, (currentQuestion(b)!.answer + 1) % 4);
      c = finishBattle(c, first.id, b, "2026-11-29");
    }
    if (solved) c = buyBossCandle(rewardSolve(rewardSolve(c, "two-sum", 3), "chunk", 1));
    if (bossFought) c = finishBoss(c, { won: false, correct: 1, total: 2, perTopic: [], finishedOn: today }, 5, [], today);
    return c;
  });

describe("storage", () => {
  it("round-trips a campaign and can clear it", () => {
    const store = memory();
    saveCampaign(store, campaign);
    expect(loadCampaign(store)).toEqual(campaign);
    saveCampaign(store, null);
    expect(loadCampaign(store)).toBeNull();
  });

  it("loads every version 2 campaign it saved, unchanged", () => {
    fc.assert(
      fc.property(campaignArb, (c) => {
        const store = memory();
        saveCampaign(store, c);
        expect(loadCampaign(store)).toEqual(c);
      }),
      { numRuns: 60 },
    );
  });

  it("treats missing, corrupted, unknown-version or wrong-shaped saves as no save", () => {
    expect(loadCampaign(memory())).toBeNull();
    expect(loadCampaign(memory({ [STORAGE_KEY]: "{not json" }))).toBeNull();
    expect(load({ ...campaign, type: "alien" })).toBeNull();
    expect(load({ ...campaign, version: 3 })).toBeNull();
    expect(load({ ...campaign, version: "2" })).toBeNull();
    expect(load({ ...campaign, oil: -1 })).toBeNull();
    expect(load(asV1({ ...campaign, type: "alien" as Campaign["type"] }))).toBeNull();
    expect(parseSave(42)).toBeNull();
    expect(parseSave(null)).toBeNull();
    expect(parseSave([])).toBeNull();
  });

  it("loads saves made before rooms tracked seen questions", () => {
    const old = {
      ...asV1(campaign),
      topics: campaign.topics.map((t) => Object.fromEntries(Object.entries(t).filter(([key]) => key !== "seen"))),
    };
    const loaded = load(old);
    expect(loaded?.topics.every((t) => Array.isArray(t.seen) && t.seen.length === 0)).toBe(true);
  });

  it("does not throw when storage is blocked", () => {
    const blocked = {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("full"); },
      removeItem: () => { throw new Error("denied"); },
    };
    expect(loadCampaign(blocked)).toBeNull();
    expect(() => saveCampaign(blocked, campaign)).not.toThrow();
    expect(() => saveCampaign(blocked, null)).not.toThrow();
  });
});

describe("migration from version 1", () => {
  it("loads a campaign saved by the version before the planner and keeps all of it", () => {
    const loaded = load(v1Save);
    expect(loaded).not.toBeNull();
    // Everything version 1 knew stays exactly as saved, including the plan and the room progress.
    expect(asV1(loaded!)).toEqual(v1Save);
    expect(loaded).toMatchObject({
      version: CAMPAIGN_VERSION,
      minutesPerDay: DEFAULT_MINUTES_PER_DAY,
      oil: 0,
      oilPaid: [],
      bossCandles: 0,
    });
    // Each missed question now haunts, missed once, from the last practice day.
    expect(loaded!.haunts).toEqual(v1Save.missed.map((id) => ({ id, since: v1Save.streak.last, misses: 1 })));
  });

  it("migrates any version 1 save: old fields kept, new ones start empty", () => {
    fc.assert(
      fc.property(campaignArb, (c) => {
        const old = asV1(c);
        const loaded = load(old);
        expect(loaded).not.toBeNull();
        expect(asV1(loaded!)).toEqual(old);
        expect(loaded).toMatchObject({ version: CAMPAIGN_VERSION, minutesPerDay: DEFAULT_MINUTES_PER_DAY, oil: 0, oilPaid: [], bossCandles: 0 });
        expect(loaded!.haunts.map((h) => h.id)).toEqual(c.missed);
        expect(loaded!.haunts.every((h) => h.misses === 1 && h.since === (c.streak.last ?? c.createdOn))).toBe(true);
        // Saving the migrated campaign writes version 2, which loads back unchanged.
        expect(load(loaded)).toEqual(loaded);
      }),
      { numRuns: 60 },
    );
  });

  it("dates hauntings from the creation day when the player never practised, and drops repeated ids", () => {
    const migrated = load({ ...asV1(campaign), missed: ["bs-1", "bs-1", "bs-2"], streak: { count: 0, last: null } });
    expect(migrated?.missed).toEqual(["bs-1", "bs-2"]);
    expect(migrated?.haunts).toEqual([
      { id: "bs-1", since: campaign.createdOn, misses: 1 },
      { id: "bs-2", since: campaign.createdOn, misses: 1 },
    ]);
  });
});
