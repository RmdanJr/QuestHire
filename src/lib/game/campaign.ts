import { getTopic, topicsForType } from "@/lib/content";
import { daysBetween } from "./dates";
import { exorciseQuestions, hauntQuestions } from "./haunts";
import { isCleared, updateMastery } from "./mastery";
import { earnOil, OIL_PER_EXORCISM, oilSource } from "./oil";
import { dailyMinutes, planOrder, planTopics, practiceDays, rankTopics, topicMinutes, type PlannableTopic } from "./scheduler";
import { type ScoutResult } from "./staircase";
import {
  CAMPAIGN_VERSION,
  type BossReport,
  type Campaign,
  type InterviewType,
  type Level,
  type PlanDay,
  type Question,
  type RoomStage,
  type TopicDef,
  type TopicProgress,
} from "./types";
import { updateStreak } from "./xp";
import { topicWeight } from "./weights";
import { ratio as battleRatio, type BattleState } from "./battle";
import type { BossPool } from "./boss";

export type CampaignInput = {
  id: string;
  company: string;
  role: string;
  type: InterviewType;
  interviewDate: string;
  jdText: string;
  skills: string[];
  today: string;
  /** Daily practice time in minutes. Missing or invalid values use DEFAULT_MINUTES_PER_DAY. */
  minutesPerDay?: number;
};

export function daysLeft(campaign: Pick<Campaign, "interviewDate">, today: string): number {
  return Math.max(0, daysBetween(today, campaign.interviewDate));
}

function newProgress(def: TopicDef, weight: number): TopicProgress {
  return {
    id: def.id,
    weight,
    stage: def.kind === "quiz" ? "scout" : "battle",
    mastery: 0,
    scoutLevel: 2,
    gaps: [],
    scoutPerfect: false,
    lastPracticed: null,
    seen: [],
  };
}

/** What the planner needs for each topic that still has content. */
function plannable(topics: readonly TopicProgress[], defs: readonly TopicDef[]): PlannableTopic[] {
  const byId = new Map(defs.map((d) => [d.id, d]));
  return topics.flatMap((t) => {
    const def = byId.get(t.id);
    return def ? [{ id: t.id, weight: t.weight, minutes: topicMinutes(def) }] : [];
  });
}

export function createCampaign(input: CampaignInput): Campaign {
  const defs = topicsForType(input.type);
  const minutesPerDay = dailyMinutes(input.minutesPerDay);
  const topics = defs.map((d) => newProgress(d, topicWeight(d, input.jdText, input.skills)));
  const plan = planTopics(plannable(topics, defs), practiceDays(input.today, input.interviewDate), minutesPerDay);
  return {
    version: CAMPAIGN_VERSION,
    id: input.id,
    company: input.company.trim(),
    role: input.role.trim(),
    type: input.type,
    interviewDate: input.interviewDate,
    createdOn: input.today,
    jdText: input.jdText,
    skills: input.skills,
    minutesPerDay,
    topics,
    plan,
    xp: 0,
    streak: { count: 0, last: null },
    missed: [],
    haunts: [],
    oil: 0,
    oilPaid: [],
    bossCandles: 0,
    boss: null,
  };
}

/**
 * Line a saved campaign up with the current content. Topics of its interview type that the save lacks join
 * as rooms available outside the plan; topics the content no longer has leave the campaign and the plan.
 * If that empties the plan, the remaining topics are planned again from `today`. Returns the same object
 * when nothing changed.
 */
export function syncWithContent(
  campaign: Campaign,
  today: string,
  defs: readonly TopicDef[] = topicsForType(campaign.type),
): Campaign {
  const known = new Set(defs.map((d) => d.id));
  const kept = campaign.topics.filter((t) => known.has(t.id));
  const have = new Set(kept.map((t) => t.id));
  const added = defs.filter((d) => !have.has(d.id)).map((d) => newProgress(d, topicWeight(d, campaign.jdText, campaign.skills)));
  const plan: PlanDay[] = campaign.plan
    .map((d) => ({ day: d.day, topicIds: d.topicIds.filter((id) => have.has(id)) }))
    .filter((d) => d.topicIds.length > 0);
  const same = added.length === 0 && kept.length === campaign.topics.length && planOrder(plan).length === planOrder(campaign.plan).length;
  if (same) return campaign;
  const topics = [...kept, ...added];
  const replan = plan.length === 0 && topics.length > 0;
  return {
    ...campaign,
    topics,
    plan: replan ? planTopics(plannable(topics, defs), practiceDays(today, campaign.interviewDate), campaign.minutesPerDay) : plan,
  };
}

export type RoomStatus = "cleared" | "open" | "locked" | "available";

/** The planned topics in play order. */
export function orderedTopics(campaign: Campaign): TopicProgress[] {
  return planOrder(campaign.plan)
    .map((id) => campaign.topics.find((t) => t.id === id))
    .filter((t): t is TopicProgress => t !== undefined);
}

/** Topics outside the plan, most important first. The player can take them in any order. */
export function availableTopics(campaign: Campaign): TopicProgress[] {
  const planned = new Set(planOrder(campaign.plan));
  return rankTopics(campaign.topics.filter((t) => !planned.has(t.id)));
}

export function isPlanned(campaign: Pick<Campaign, "plan">, topicId: string): boolean {
  return campaign.plan.some((d) => d.topicIds.includes(topicId));
}

/** Planned rooms open one at a time in plan order. Rooms outside the plan are available whenever the player likes. */
export function roomStatus(campaign: Campaign, topicId: string): RoomStatus {
  const topic = campaign.topics.find((t) => t.id === topicId);
  if (!topic) return "locked";
  if (topic.stage === "cleared") return "cleared";
  if (!isPlanned(campaign, topicId)) return "available";
  const firstOpen = orderedTopics(campaign).find((t) => t.stage !== "cleared");
  return firstOpen?.id === topicId ? "open" : "locked";
}

/** The boss door opens once every planned room is cleared. Rooms outside the plan never hold it shut. */
export function bossUnlocked(campaign: Campaign): boolean {
  const planned = orderedTopics(campaign);
  return planned.length > 0 && planned.every((t) => t.stage === "cleared");
}

/** Question pools for the final boss: the planned topics. */
export function bossPools(campaign: Campaign): BossPool[] {
  return orderedTopics(campaign).map((t) => ({
    topicId: t.id,
    weight: t.weight,
    questions: getTopic(t.id)?.questions ?? [],
    seen: t.seen,
  }));
}

function addSeen(campaign: Campaign, topicId: string, ids: readonly string[]): string[] {
  const current = campaign.topics.find((t) => t.id === topicId)?.seen ?? [];
  return [...new Set([...current, ...ids])];
}

function patchTopic(campaign: Campaign, id: string, patch: Partial<TopicProgress>): Campaign {
  return { ...campaign, topics: campaign.topics.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

/** Bank the XP, haunt the missed questions and extend the streak. */
function practised(campaign: Campaign, xp: number, missed: readonly string[], today: string): Campaign {
  return {
    ...hauntQuestions(campaign, missed, today),
    xp: campaign.xp + xp,
    streak: updateStreak(campaign.streak, today),
  };
}

export function completeScout(campaign: Campaign, topicId: string, result: ScoutResult, xp: number, today: string): Campaign {
  const next: RoomStage = result.perfect ? "battle" : "lore";
  const patched = patchTopic(campaign, topicId, {
    stage: next,
    mastery: result.mastery,
    scoutLevel: result.level,
    gaps: result.gaps,
    scoutPerfect: result.perfect,
    lastPracticed: today,
    seen: addSeen(campaign, topicId, result.asked),
  });
  return practised(patched, xp, result.missed, today);
}

export function finishLore(campaign: Campaign, topicId: string): Campaign {
  return patchTopic(campaign, topicId, { stage: "battle" });
}

export function finishBattle(campaign: Campaign, topicId: string, battle: BattleState, today: string): Campaign {
  const topic = campaign.topics.find((t) => t.id === topicId);
  if (!topic) return campaign;
  const won = battle.status === "won";
  const mastery = updateMastery(topic.mastery, battleRatio(battle));
  const patched = patchTopic(campaign, topicId, {
    stage: won ? "check" : "battle",
    mastery: won ? mastery : topic.mastery,
    lastPracticed: today,
    seen: addSeen(campaign, topicId, battle.log.map((l) => l.questionId)),
  });
  return practised(patched, battle.xp, battle.missed, today);
}

export function finishCheck(campaign: Campaign, topicId: string, battle: BattleState, today: string): Campaign {
  const topic = campaign.topics.find((t) => t.id === topicId);
  if (!topic) return campaign;
  const mastery = battle.status === "won" ? updateMastery(topic.mastery, battleRatio(battle)) : topic.mastery;
  const cleared = battle.status === "won" && isCleared(mastery);
  const patched = patchTopic(campaign, topicId, {
    stage: cleared ? "cleared" : "battle",
    mastery,
    lastPracticed: today,
    seen: addSeen(campaign, topicId, battle.log.map((l) => l.questionId)),
  });
  return practised(patched, battle.xp, battle.missed, today);
}

/** Code and design rooms are graded by a score from 0 to 1. A full pass clears the room. */
export function finishProject(campaign: Campaign, topicId: string, score: number, passed: boolean, today: string): Campaign {
  const topic = campaign.topics.find((t) => t.id === topicId);
  if (!topic) return campaign;
  const mastery = Math.max(topic.mastery, Math.round(Math.min(1, Math.max(0, score)) * 100));
  const patched = patchTopic(campaign, topicId, {
    stage: passed ? "cleared" : "battle",
    mastery: passed ? Math.max(mastery, 80) : mastery,
    lastPracticed: today,
  });
  return practised(patched, passed ? 50 : 10, [], today);
}

/** Record the boss result. The extra candles bought with oil burn down in the fight, won or lost. */
export function finishBoss(campaign: Campaign, report: BossReport, xp: number, missed: string[], today: string): Campaign {
  return practised({ ...campaign, boss: report, bossCandles: 0 }, xp, missed, today);
}

/**
 * Freshness rank: never-shown questions first, then ones the player got wrong (worth a second try),
 * then ones already answered right. Repeats only happen once a room runs out of new questions.
 */
function freshness(q: Question, seen: readonly string[], missed: readonly string[]): number {
  if (!seen.includes(q.id)) return 0;
  return missed.includes(q.id) ? 1 : 2;
}

/** Practice battle: fresh questions first; within that, gap levels first, then easy to hard. */
export function battleQuestions(
  questions: readonly Question[],
  gaps: readonly Level[],
  seen: readonly string[] = [],
  missed: readonly string[] = [],
  count = 5,
): Question[] {
  const gapRank = (q: Question) => (gaps.includes(q.level) ? 0 : 1);
  return [...questions]
    .sort((a, b) => freshness(a, seen, missed) - freshness(b, seen, missed) || gapRank(a) - gapRank(b) || a.level - b.level)
    .slice(0, count);
}

/** Mastery check: fresh questions first, hardest first within each group. */
export function checkQuestions(
  questions: readonly Question[],
  seen: readonly string[] = [],
  missed: readonly string[] = [],
  count = 3,
): Question[] {
  return [...questions]
    .sort((a, b) => freshness(a, seen, missed) - freshness(b, seen, missed) || b.level - a.level)
    .slice(0, count);
}

/**
 * Review chamber: a haunted question answered right is exorcised and pays lantern oil the first time;
 * one answered wrong keeps haunting and grows stronger.
 */
export function finishReview(campaign: Campaign, battle: BattleState, today: string): Campaign {
  const beaten = battle.log.filter((l) => l.correct).map((l) => l.questionId);
  const { campaign: freed, exorcised } = exorciseQuestions(campaign, beaten);
  const paid = exorcised.reduce((c, id) => earnOil(c, oilSource.exorcism(id), OIL_PER_EXORCISM), freed);
  return practised(paid, battle.xp, battle.missed, today);
}
