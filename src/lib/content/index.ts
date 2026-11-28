import type { InterviewType, TopicDef } from "@/lib/game/types";
import algorithmic from "./data/algorithmic.json";
import behavioral from "./data/behavioral.json";
import liveCoding from "./data/live-coding.json";
import screen from "./data/screen.json";
import systemDesign from "./data/system-design.json";

/** Content is plain JSON so it stays data, not code. `content.test.ts` checks its shape. */
export const ALL_TOPICS: readonly TopicDef[] = [
  ...screen,
  ...behavioral,
  ...systemDesign,
  ...algorithmic,
  ...liveCoding,
] as TopicDef[];

export function topicsForType(type: InterviewType): TopicDef[] {
  return ALL_TOPICS.filter((t) => t.type === type);
}

export function getTopic(id: string): TopicDef | undefined {
  return ALL_TOPICS.find((t) => t.id === id);
}

export function getQuestion(id: string) {
  for (const topic of ALL_TOPICS) {
    const q = topic.questions.find((x) => x.id === id);
    if (q) return q;
  }
  return undefined;
}
