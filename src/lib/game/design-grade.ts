import type { KeyPoint } from "@/lib/content/design";

export const DESIGN_PASS_RATIO = 0.6;

export type StageGrade = {
  hit: string[];
  missed: string[];
  ratio: number;
  passed: boolean;
};

/** Offline rubric check: a key point counts when any of its phrases appears in the answer. */
export function gradeStage(answer: string, keyPoints: readonly KeyPoint[]): StageGrade {
  const text = answer.toLowerCase();
  const hit: string[] = [];
  const missed: string[] = [];
  for (const point of keyPoints) {
    (point.any.some((p) => text.includes(p)) ? hit : missed).push(point.label);
  }
  const ratio = keyPoints.length === 0 ? 0 : hit.length / keyPoints.length;
  return { hit, missed, ratio, passed: ratio >= DESIGN_PASS_RATIO };
}
