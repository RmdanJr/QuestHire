import { getTopic } from "@/lib/content";
import type { BossReport } from "./types";

export type ReportLine = { topicId: string; name: string; percent: number; advice: string };

/** "What to improve before the real interview", weakest topic first. */
export function improvementReport(report: BossReport): ReportLine[] {
  return report.perTopic
    .map((entry) => {
      const percent = entry.total === 0 ? 0 : Math.round((entry.correct / entry.total) * 100);
      const name = getTopic(entry.topicId)?.name ?? entry.topicId;
      let advice = "Keep this sharp with a quick review the day before.";
      if (percent < 50) advice = "Replay this room and read its lore scrolls again.";
      else if (percent < 80) advice = "Practise the missed questions in the review chamber.";
      return { topicId: entry.topicId, name, percent, advice };
    })
    .sort((a, b) => a.percent - b.percent);
}

export const GUARDIANS: Record<string, { name: string; taunt: string }> = {
  screen: { name: "The Gatekeeper Recruiter", taunt: "Tell me about yourself... in ninety seconds." },
  behavioral: { name: "The Storyteller Wraith", taunt: "Tell me about a time you failed." },
  "system-design": { name: "The Architect Lich", taunt: "Design it. Then tell me what breaks first." },
  algorithmic: { name: "The Skeleton Compiler", taunt: "Can you do better than O(n squared)?" },
  "live-coding": { name: "The Pair-Programming Poltergeist", taunt: "Share your screen. Narrate everything." },
};
