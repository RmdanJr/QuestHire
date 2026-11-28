export const INTERVIEW_TYPES = [
  "screen",
  "behavioral",
  "system-design",
  "algorithmic",
  "live-coding",
] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const INTERVIEW_TYPE_LABELS: Record<InterviewType, string> = {
  screen: "Initial / HR screen",
  behavioral: "Behavioral",
  "system-design": "System design",
  algorithmic: "Algorithmic coding",
  "live-coding": "Live coding",
};

/** 1 = easy, 3 = hard. */
export type Level = 1 | 2 | 3;

export type Question = {
  id: string;
  level: Level;
  prompt: string;
  options: readonly string[];
  /** Index into `options`. */
  answer: number;
  explanation: string;
};

export type LoreScroll = {
  /** The scroll is shown when the player missed something at this level. */
  level: Level;
  title: string;
  body: string;
};

export type TopicKind = "quiz" | "code" | "design";

export type TopicDef = {
  id: string;
  type: InterviewType;
  kind: TopicKind;
  name: string;
  blurb: string;
  /** Lowercase words that make this topic more important when found in a JD. */
  keywords: readonly string[];
  lore: readonly LoreScroll[];
  questions: readonly Question[];
};

export type RoomStage = "scout" | "lore" | "battle" | "check" | "cleared";

export type TopicProgress = {
  id: string;
  weight: number;
  stage: RoomStage;
  /** 0..100 */
  mastery: number;
  scoutLevel: Level;
  /** Levels of scout questions that were answered wrong. */
  gaps: Level[];
  scoutPerfect: boolean;
  /** yyyy-mm-dd of the last practice, used for decay. */
  lastPracticed: string | null;
  /** Ids of questions already shown in this room, so later stages can avoid repeats. */
  seen: string[];
};

export type PlanDay = { day: number; topicIds: string[] };

export type Streak = { count: number; last: string | null };

export type BossReport = {
  won: boolean;
  correct: number;
  total: number;
  perTopic: { topicId: string; correct: number; total: number }[];
  finishedOn: string;
};

export type Campaign = {
  id: string;
  company: string;
  role: string;
  type: InterviewType;
  /** yyyy-mm-dd */
  interviewDate: string;
  createdOn: string;
  jdText: string;
  skills: string[];
  topics: TopicProgress[];
  plan: PlanDay[];
  xp: number;
  streak: Streak;
  missed: string[];
  boss: BossReport | null;
};
