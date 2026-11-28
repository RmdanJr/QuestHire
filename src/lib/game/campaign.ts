import { getTopic, topicsForType } from "@/lib/content";
import type { Question } from "./types";
import { daysBetween } from "./dates";
import { isCleared, updateMastery } from "./mastery";
import { planOrder, schedule } from "./scheduler";
import { type ScoutResult } from "./staircase";
import {
  type BossReport,
  type Campaign,
  type InterviewType,
  type Level,
  type RoomStage,
  type TopicProgress,
} from "./types";
import { updateStreak } from "./xp";
import { topicWeight } from "./weights";
import { ratio as battleRatio, type BattleState } from "./battle";

export type CampaignInput = {
  id: string;
  company: string;
  role: string;
  type: InterviewType;
  interviewDate: string;
  jdText: string;
  skills: string[];
  today: string;
};

export function daysLeft(campaign: Pick<Campaign, "interviewDate">, today: string): number {
  return Math.max(0, daysBetween(today, campaign.interviewDate));
}

export function createCampaign(input: CampaignInput): Campaign {
  const defs = topicsForType(input.type);
  const weighted = defs.map((d) => ({ id: d.id, weight: topicWeight(d, input.jdText, input.skills) }));
  const plan = schedule(weighted, Math.max(1, daysBetween(input.today, input.interviewDate)));
  const topics: TopicProgress[] = weighted.map((w) => ({
    id: w.id,
    weight: w.weight,
    stage: getTopic(w.id)?.kind === "quiz" ? "scout" : "battle",
    mastery: 0,
    scoutLevel: 2,
    gaps: [],
    scoutPerfect: false,
    lastPracticed: null,
  }));
  return {
    id: input.id,
    company: input.company.trim(),
    role: input.role.trim(),
    type: input.type,
    interviewDate: input.interviewDate,
    createdOn: input.today,
    jdText: input.jdText,
    skills: input.skills,
    topics,
    plan,
    xp: 0,
    streak: { count: 0, last: null },
    missed: [],
    boss: null,
  };
}

export type RoomStatus = "cleared" | "open" | "locked";

export function orderedTopics(campaign: Campaign): TopicProgress[] {
  return planOrder(campaign.plan)
    .map((id) => campaign.topics.find((t) => t.id === id))
    .filter((t): t is TopicProgress => t !== undefined);
}

export function roomStatus(campaign: Campaign, topicId: string): RoomStatus {
  const ordered = orderedTopics(campaign);
  const topic = ordered.find((t) => t.id === topicId);
  if (!topic) return "locked";
  if (topic.stage === "cleared") return "cleared";
  const firstOpen = ordered.find((t) => t.stage !== "cleared");
  return firstOpen?.id === topicId ? "open" : "locked";
}

export function bossUnlocked(campaign: Campaign): boolean {
  return campaign.topics.length > 0 && campaign.topics.every((t) => t.stage === "cleared");
}

function patchTopic(campaign: Campaign, id: string, patch: Partial<TopicProgress>): Campaign {
  return { ...campaign, topics: campaign.topics.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

function practised(campaign: Campaign, xp: number, missed: string[], today: string): Campaign {
  return {
    ...campaign,
    xp: campaign.xp + xp,
    missed: [...new Set([...campaign.missed, ...missed])],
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

export function finishBoss(campaign: Campaign, report: BossReport, xp: number, missed: string[], today: string): Campaign {
  return practised({ ...campaign, boss: report }, xp, missed, today);
}

/** Five questions for the practice battle: gap levels first, then the rest from easy to hard. */
export function battleQuestions(questions: readonly Question[], gaps: readonly Level[], count = 5): Question[] {
  const inGap = questions.filter((q) => gaps.includes(q.level));
  const rest = questions.filter((q) => !gaps.includes(q.level)).sort((a, b) => a.level - b.level);
  return [...inGap, ...rest].slice(0, count);
}

/** Mastery check: the three hardest questions. */
export function checkQuestions(questions: readonly Question[]): Question[] {
  return [...questions].sort((a, b) => b.level - a.level).slice(0, 3);
}

/** Review chamber: questions answered right leave the missed list, wrong ones stay or return. */
export function finishReview(campaign: Campaign, battle: BattleState, today: string): Campaign {
  const rightNow = new Set(battle.log.filter((l) => l.correct).map((l) => l.questionId));
  const missed = [...new Set([...campaign.missed.filter((id) => !rightNow.has(id)), ...battle.missed])];
  return { ...practised(campaign, battle.xp, [], today), missed };
}
