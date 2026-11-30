import { daysBetween } from "./dates";
import type { Campaign, Haunt } from "./types";

/** 1 faint, 2 restless, 3 vengeful. */
export type HauntLevel = 1 | 2 | 3;

export const HAUNT_LEVEL_NAMES: Readonly<Record<HauntLevel, string>> = { 1: "faint", 2: "restless", 3: "vengeful" };

/** A haunting left unreviewed grows one level stronger every this many days. */
export const HAUNT_GROWTH_DAYS = 2;

type Haunted = Pick<Campaign, "missed" | "haunts" | "createdOn">;

/** The record for a haunted question. One without a record counts as missed once, on the day the campaign began. */
function recordFor(campaign: Haunted, id: string): Haunt {
  return campaign.haunts.find((h) => h.id === id) ?? { id, since: campaign.createdOn, misses: 1 };
}

/** One record per haunted question, in the order of the missed list. */
export function hauntsOf(campaign: Haunted): Haunt[] {
  return campaign.missed.map((id) => recordFor(campaign, id));
}

/**
 * Questions answered wrong start haunting the player from `today`. A question that already haunts
 * keeps its place and its first date, and counts one more miss.
 */
export function hauntQuestions<T extends Haunted>(campaign: T, ids: readonly string[], today: string): T {
  if (ids.length === 0) return campaign;
  const wrong = new Set(ids);
  const before = new Set(campaign.missed);
  const missed = [...before, ...[...wrong].filter((id) => !before.has(id))];
  const haunts = missed.map((id): Haunt => {
    if (!before.has(id)) return { id, since: today, misses: 1 };
    const record = recordFor(campaign, id);
    return wrong.has(id) ? { ...record, misses: record.misses + 1 } : record;
  });
  return { ...campaign, missed, haunts };
}

/**
 * Questions answered right in the review chamber stop haunting. This is the only way a haunting ends.
 * Also returns the ids that were lifted, so the caller can pay their lantern oil.
 */
export function exorciseQuestions<T extends Haunted>(campaign: T, ids: readonly string[]): { campaign: T; exorcised: string[] } {
  const beaten = new Set(ids);
  const exorcised = campaign.missed.filter((id) => beaten.has(id));
  if (exorcised.length === 0) return { campaign, exorcised };
  const missed = campaign.missed.filter((id) => !beaten.has(id));
  return { campaign: { ...campaign, missed, haunts: missed.map((id) => recordFor(campaign, id)) }, exorcised };
}

/** Starts at 1, then one level more for each miss after the first and for every HAUNT_GROWTH_DAYS since the first miss. */
export function hauntLevel(haunt: Haunt, today: string): HauntLevel {
  const waited = daysBetween(haunt.since, today);
  const growth = Number.isFinite(waited) && waited > 0 ? Math.floor(waited / HAUNT_GROWTH_DAYS) : 0;
  const strength = 1 + Math.max(0, haunt.misses - 1) + growth;
  if (strength >= 3) return 3;
  return strength >= 2 ? 2 : 1;
}

/** Review chamber order: the strongest haunting first, then the question missed earliest. */
export function reviewQueue(campaign: Haunted, today: string): string[] {
  return hauntsOf(campaign)
    .map((haunt, index) => ({ haunt, index, level: hauntLevel(haunt, today) }))
    .sort((a, b) => b.level - a.level || a.haunt.since.localeCompare(b.haunt.since) || a.index - b.index)
    .map(({ haunt }) => haunt.id);
}
