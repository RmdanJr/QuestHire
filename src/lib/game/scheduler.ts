import type { PlanDay } from "./types";

export type WeightedTopic = { id: string; weight: number };

/**
 * Spread topics over the days left. Heavier topics come first, ties keep the input order.
 * Topic i lands on day 1 + floor(i * days / n), so days never go backwards and every
 * topic is scheduled exactly once. Days without topics are left out of the plan.
 */
export function schedule(topics: readonly WeightedTopic[], daysLeft: number): PlanDay[] {
  const days = Math.max(1, Math.floor(daysLeft));
  const ordered = topics
    .map((t, index) => ({ ...t, index }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  const n = ordered.length;
  const byDay = new Map<number, string[]>();
  ordered.forEach((topic, i) => {
    const day = Math.min(days, 1 + Math.floor((i * days) / n));
    byDay.set(day, [...(byDay.get(day) ?? []), topic.id]);
  });
  return [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, topicIds]) => ({ day, topicIds }));
}

/** Topic ids in play order. */
export function planOrder(plan: readonly PlanDay[]): string[] {
  return plan.flatMap((d) => d.topicIds);
}
