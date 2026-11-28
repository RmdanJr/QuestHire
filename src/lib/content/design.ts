import problems from "./data/design-problems.json";

export type KeyPoint = { label: string; any: readonly string[] };

export type DesignStage = {
  id: string;
  title: string;
  prompt: string;
  keyPoints: readonly KeyPoint[];
};

export type DesignProblem = {
  id: string;
  title: string;
  scenario: string;
  stages: readonly DesignStage[];
};

/**
 * Attribution shown wherever these problems appear. The problem ideas follow the
 * system-design-primer by Donne Martin (CC BY 4.0). The wording and rubrics here are
 * our own adaptation, not copied text.
 */
export const DESIGN_ATTRIBUTION = {
  text: "Problem ideas adapted from the System Design Primer by Donne Martin, licensed CC BY 4.0. Wording and rubrics are our own adaptation.",
  url: "https://github.com/donnemartin/system-design-primer",
  license: "CC BY 4.0",
} as const;

export const DESIGN_PROBLEMS: readonly DesignProblem[] = problems;
