import { z } from "zod";
import { DEFAULT_MINUTES_PER_DAY } from "./scheduler";
import { CAMPAIGN_VERSION, INTERVIEW_TYPES, type Campaign } from "./types";

/**
 * The key keeps its first name on purpose: a build from before the planner can still read a newer save
 * (it ignores fields it does not know). The save itself carries `version`.
 */
export const STORAGE_KEY = "questhire.campaign.v1";

const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Version 1: saves written before the planner, lantern oil and haunted questions. They have no `version` field. */
const campaignV1 = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  type: z.enum(INTERVIEW_TYPES),
  interviewDate: isoDate,
  createdOn: isoDate,
  jdText: z.string(),
  skills: z.array(z.string()),
  topics: z.array(
    z.object({
      id: z.string(),
      weight: z.number(),
      stage: z.enum(["scout", "lore", "battle", "check", "cleared"]),
      mastery: z.number().min(0).max(100),
      scoutLevel: level,
      gaps: z.array(level),
      scoutPerfect: z.boolean(),
      lastPracticed: isoDate.nullable(),
      // Saves from before the seen list load with an empty one.
      seen: z.array(z.string()).default([]),
    }),
  ),
  plan: z.array(z.object({ day: z.number(), topicIds: z.array(z.string()) })),
  xp: z.number().min(0),
  streak: z.object({ count: z.number().min(0), last: isoDate.nullable() }),
  missed: z.array(z.string()),
  boss: z
    .object({
      won: z.boolean(),
      correct: z.number(),
      total: z.number(),
      perTopic: z.array(z.object({ topicId: z.string(), correct: z.number(), total: z.number() })),
      finishedOn: isoDate,
    })
    .nullable(),
});

const campaignV2 = campaignV1.extend({
  version: z.literal(CAMPAIGN_VERSION),
  minutesPerDay: z.number().int().min(1).max(1440),
  haunts: z.array(z.object({ id: z.string(), since: isoDate, misses: z.number().int().min(1) })),
  oil: z.number().min(0),
  oilPaid: z.array(z.string()),
  bossCandles: z.number().int().min(0),
});

type CampaignV1 = z.infer<typeof campaignV1>;

/**
 * Bring a version 1 save up to date. Its plan and progress stay as they were. The daily time takes the default,
 * oil and bought candles start empty, and each missed question haunts as missed once, from the last practice day.
 */
function migrateV1(save: CampaignV1): Campaign {
  const missed = [...new Set(save.missed)];
  const since = save.streak.last ?? save.createdOn;
  return {
    ...save,
    version: CAMPAIGN_VERSION,
    minutesPerDay: DEFAULT_MINUTES_PER_DAY,
    missed,
    haunts: missed.map((id) => ({ id, since, misses: 1 })),
    oil: 0,
    oilPaid: [],
    bossCandles: 0,
  };
}

function savedVersion(data: unknown): unknown {
  if (typeof data !== "object" || data === null) return undefined;
  return "version" in data ? data.version : 1;
}

/** Read save data of any known version and bring it to the current one. Anything else counts as no save. */
export function parseSave(data: unknown): Campaign | null {
  const version = savedVersion(data);
  if (version === CAMPAIGN_VERSION) {
    const parsed = campaignV2.safeParse(data);
    return parsed.success ? parsed.data : null;
  }
  if (version === 1) {
    const parsed = campaignV1.safeParse(data);
    return parsed.success ? migrateV1(parsed.data) : null;
  }
  return null;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Read the saved campaign. Anything corrupted or from an unknown version is treated as no save. */
export function loadCampaign(store: Store): Campaign | null {
  try {
    const raw = store.getItem(STORAGE_KEY);
    return raw ? parseSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveCampaign(store: Store, campaign: Campaign | null): void {
  try {
    if (campaign) store.setItem(STORAGE_KEY, JSON.stringify(campaign));
    else store.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be full or blocked (private mode). The game keeps working in memory.
  }
}
