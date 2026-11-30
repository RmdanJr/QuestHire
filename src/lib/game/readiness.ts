import { daysBetween } from "./dates";
import { planOrder } from "./scheduler";
import type { Campaign, TopicProgress } from "./types";

const DAILY_DECAY = 0.97;

/** Mastery after forgetting a bit each day since the last practice. */
export function decayedMastery(topic: TopicProgress, today: string): number {
  if (!topic.lastPracticed) return topic.mastery;
  const idle = Math.max(0, daysBetween(topic.lastPracticed, today));
  return topic.mastery * DAILY_DECAY ** idle;
}

/** Weighted mean of decayed mastery, 0..100. */
export function readiness(topics: readonly TopicProgress[], today: string): number {
  const total = topics.reduce((sum, t) => sum + t.weight, 0);
  if (total === 0) return 0;
  const value = topics.reduce((sum, t) => sum + t.weight * decayedMastery(t, today), 0) / total;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Readiness for a campaign: the planned rooms count, rooms outside the plan are extra practice. */
export function campaignReadiness(campaign: Pick<Campaign, "topics" | "plan">, today: string): number {
  const planned = new Set(planOrder(campaign.plan));
  const topics = campaign.topics.filter((t) => planned.has(t.id));
  return readiness(topics.length > 0 ? topics : campaign.topics, today);
}
