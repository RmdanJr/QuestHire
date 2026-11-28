export type TestOutcome = {
  index: number;
  hidden: boolean;
  passed: boolean;
  /** Short message. Hidden tests never reveal arguments or expected values. */
  message: string;
};

export type RunSummary = {
  compileError: string | null;
  outcomes: TestOutcome[];
  passed: number;
  total: number;
};
