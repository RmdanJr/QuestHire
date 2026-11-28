import { z } from "zod";
import { INTERVIEW_TYPES, type Campaign } from "./types";

export const STORAGE_KEY = "questhire.campaign.v1";

const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const campaignSchema = z.object({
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

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Read the saved campaign. Anything corrupted or from another version is treated as no save. */
export function loadCampaign(store: Store): Campaign | null {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = campaignSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as Campaign) : null;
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
