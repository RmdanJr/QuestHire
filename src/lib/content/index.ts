import type { InterviewType, TopicDef } from "@/lib/game/types";
import { algorithmicTopics } from "./algorithmic";
import { behavioralTopics } from "./behavioral";
import { liveCodingTopics } from "./live-coding";
import { screenTopics } from "./screen";
import { systemDesignTopics } from "./system-design";

export const ALL_TOPICS: readonly TopicDef[] = [
  ...screenTopics,
  ...behavioralTopics,
  ...systemDesignTopics,
  ...algorithmicTopics,
  ...liveCodingTopics,
];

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
