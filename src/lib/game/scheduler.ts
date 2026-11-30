import { daysBetween } from "./dates";
import type { PlanDay, TopicDef } from "./types";

/** A topic as the planner sees it. */
export type PlannableTopic = { id: string; weight: number; minutes: number };

/** Daily practice choices offered in the summoning circle, in minutes. */
export const DAILY_MINUTE_OPTIONS = [15, 30, 45, 60, 90, 120] as const;
export const DEFAULT_MINUTES_PER_DAY = 30;
const MINUTES_IN_A_DAY = 1440;

/** Minutes to clear a room of each kind when the topic gives no estimate. */
const KIND_MINUTES: Readonly<Partial<Record<string, number>>> = { quiz: 15, code: 30, design: 40 };
const FALLBACK_MINUTES = 20;

function wholeMinutes(value: number | undefined): number | undefined {
  return value !== undefined && Number.isFinite(value) && value >= 1 ? Math.round(value) : undefined;
}

/** Estimated minutes to clear a topic's room: its own estimate, else the default for its kind. */
export function topicMinutes(def: Pick<TopicDef, "kind" | "minutes">): number {
  return wholeMinutes(def.minutes) ?? KIND_MINUTES[def.kind] ?? FALLBACK_MINUTES;
}

/** The daily practice time to plan with: whole minutes from 1 to a full day, else the default. */
export function dailyMinutes(value: number | undefined): number {
  return value !== undefined && Number.isFinite(value) && value >= 1
    ? Math.min(MINUTES_IN_A_DAY, Math.floor(value))
    : DEFAULT_MINUTES_PER_DAY;
}

/** Days of practice before the interview. Today counts, the interview day does not, and there is always one. */
export function practiceDays(today: string, interviewDate: string): number {
  const days = daysBetween(today, interviewDate);
  return Number.isFinite(days) ? Math.max(1, days) : 1;
}

/** Most important first: higher weight, then the content order. */
export function rankTopics<T extends { weight: number }>(topics: readonly T[]): T[] {
  return topics
    .map((topic, index) => ({ topic, index }))
    .sort((a, b) => b.topic.weight - a.topic.weight || a.index - b.index)
    .map(({ topic }) => topic);
}

type Sized = { id: string; minutes: number };

/** Take topics in rank order while they fit the budget; a topic that does not fit leaves room for smaller ones. */
function pickFitting(ranked: readonly Sized[], budget: number): Sized[] {
  const picked: Sized[] = [];
  let used = 0;
  for (const topic of ranked) {
    if (used + topic.minutes <= budget) {
      picked.push(topic);
      used += topic.minutes;
    }
  }
  if (picked.length > 0 || ranked.length === 0) return picked;
  // Nothing fits: plan the shortest topic alone (the first in rank on a tie), so there is always a room to play.
  // It is the topic this loop would pick first if the budget grew just enough to fit one.
  return [ranked.reduce((best, topic) => (topic.minutes < best.minutes ? topic : best), ranked[0])];
}

/** Each topic lands on the day its work starts at a steady pace of (planned minutes / days). */
function spread(planned: readonly Sized[], days: number): PlanDay[] {
  const total = planned.reduce((sum, t) => sum + t.minutes, 0);
  const plan: PlanDay[] = [];
  let start = 0;
  for (const topic of planned) {
    const day = Math.min(days, 1 + Math.floor((start * days) / total));
    const last = plan.at(-1);
    if (last?.day === day) last.topicIds.push(topic.id);
    else plan.push({ day, topicIds: [topic.id] });
    start += topic.minutes;
  }
  return plan;
}

/**
 * Plan the rooms that fit before the interview.
 *
 * Topics are taken from most to least important. Each joins the plan while its minutes still fit in
 * `days * minutesPerDay`; a topic that does not fit stays available outside the plan, and smaller topics
 * further down can still use the time left. If not even one topic fits, the shortest one is planned alone.
 *
 * Planned topics keep that order and are spread evenly over the days, so the pace never asks for more
 * than the daily time. Days without topics are left out of the plan.
 */
export function planTopics(topics: readonly PlannableTopic[], days: number, minutesPerDay: number): PlanDay[] {
  const dayCount = Number.isFinite(days) ? Math.max(1, Math.floor(days)) : 1;
  const budget = dayCount * dailyMinutes(minutesPerDay);
  const ranked = rankTopics(topics).map((t) => ({ id: t.id, minutes: wholeMinutes(t.minutes) ?? FALLBACK_MINUTES }));
  return spread(pickFitting(ranked, budget), dayCount);
}

/** Topic ids in play order. */
export function planOrder(plan: readonly PlanDay[]): string[] {
  return plan.flatMap((d) => d.topicIds);
}
