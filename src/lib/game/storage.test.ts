import { describe, expect, it } from "vitest";
import { createCampaign } from "./campaign";
import { loadCampaign, saveCampaign, STORAGE_KEY } from "./storage";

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

describe("storage", () => {
  it("round-trips a campaign and can clear it", () => {
    const store = memory();
    saveCampaign(store, campaign);
    expect(loadCampaign(store)).toEqual(campaign);
    saveCampaign(store, null);
    expect(loadCampaign(store)).toBeNull();
  });

  it("treats missing, corrupted or wrong-shaped saves as no save", () => {
    expect(loadCampaign(memory())).toBeNull();
    expect(loadCampaign(memory({ [STORAGE_KEY]: "{not json" }))).toBeNull();
    expect(loadCampaign(memory({ [STORAGE_KEY]: JSON.stringify({ ...campaign, type: "alien" }) }))).toBeNull();
  });

  it("loads saves made before rooms tracked seen questions", () => {
    const old = {
      ...campaign,
      topics: campaign.topics.map((t) => Object.fromEntries(Object.entries(t).filter(([key]) => key !== "seen"))),
    };
    const loaded = loadCampaign(memory({ [STORAGE_KEY]: JSON.stringify(old) }));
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
