import type { TopicDef } from "./types";

function countHits(text: string, keywords: readonly string[]): number {
  const lower = text.toLowerCase();
  return keywords.filter((k) => lower.includes(k)).length;
}

/**
 * How much a topic matters for this campaign. Words from the job description raise it,
 * skills already on the resume lower it a little (the gap is smaller). Always in [0.2, 6].
 */
export function topicWeight(topic: TopicDef, jdText: string, skills: readonly string[]): number {
  const jdHits = countHits(jdText, topic.keywords);
  const resumeHits = countHits(skills.join(" "), topic.keywords);
  const raw = 1 + jdHits - 0.4 * Math.min(resumeHits, 2);
  return Math.round(Math.min(6, Math.max(0.2, raw)) * 100) / 100;
}
