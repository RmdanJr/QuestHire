export type CodeTest = { args: unknown[]; expected: unknown; hidden?: boolean };

export type CodeProblem = {
  id: string;
  topicId: string;
  title: string;
  statement: string;
  functionName: string;
  starter: string;
  tests: CodeTest[];
  /** Hint offered by the Archivist. */
  hint: string;
};

export const CODE_PROBLEMS: readonly CodeProblem[] = [
  {
    id: "two-sum",
    topicId: "algo-duel",
    title: "Two Sum",
    statement:
      "Given an array of integers `nums` and an integer `target`, return the indices [i, j] (i < j) of the two numbers that add up to `target`. Exactly one solution exists.",
    functionName: "twoSum",
    starter: "function twoSum(nums, target) {\n  // your code here\n}\n",
    hint: "Keep a map from value to index. For each number, look for target minus number.",
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1], hidden: true },
      { args: [[-1, -2, -3, -4, -5], -8], expected: [2, 4], hidden: true },
    ],
  },
  {
    id: "valid-parentheses",
    topicId: "algo-duel",
    title: "Valid Parentheses",
    statement:
      "Given a string made only of the characters ()[]{}, return true if every bracket is closed by the same type in the correct order.",
    functionName: "isValid",
    starter: "function isValid(s) {\n  // your code here\n}\n",
    hint: "A stack: push openers, and when you see a closer the top must match.",
    tests: [
      { args: ["()"], expected: true },
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
      { args: ["([)]"], expected: false, hidden: true },
      { args: [""], expected: true, hidden: true },
      { args: ["(("], expected: false, hidden: true },
    ],
  },
  {
    id: "best-time",
    topicId: "algo-duel",
    title: "Best Time to Trade",
    statement:
      "`prices[i]` is a stock price on day i. Buy once and sell later. Return the maximum profit, or 0 if no profit is possible.",
    functionName: "maxProfit",
    starter: "function maxProfit(prices) {\n  // your code here\n}\n",
    hint: "Track the lowest price seen so far and the best difference.",
    tests: [
      { args: [[7, 1, 5, 3, 6, 4]], expected: 5 },
      { args: [[7, 6, 4, 3, 1]], expected: 0 },
      { args: [[1]], expected: 0, hidden: true },
      { args: [[2, 4, 1, 9]], expected: 8, hidden: true },
    ],
  },
  {
    id: "slugify",
    topicId: "live-build",
    title: "Slugify a title",
    statement:
      "Write `slugify(title)`: lowercase the text, replace every run of non-alphanumeric characters with a single hyphen, and trim hyphens from both ends.",
    functionName: "slugify",
    starter: "function slugify(title) {\n  // your code here\n}\n",
    hint: "One regular expression replace, then trim the edges.",
    tests: [
      { args: ["Hello, World!"], expected: "hello-world" },
      { args: ["  Spooky   Library  "], expected: "spooky-library" },
      { args: ["A--B__C"], expected: "a-b-c", hidden: true },
      { args: ["!!!"], expected: "", hidden: true },
    ],
  },
  {
    id: "chunk",
    topicId: "live-build",
    title: "Chunk an array",
    statement:
      "Write `chunk(items, size)` that splits an array into groups of `size`. The last group may be shorter. If size is below 1, return an empty array.",
    functionName: "chunk",
    starter: "function chunk(items, size) {\n  // your code here\n}\n",
    hint: "Loop with a step of size and slice.",
    tests: [
      { args: [[1, 2, 3, 4, 5], 2], expected: [[1, 2], [3, 4], [5]] },
      { args: [[], 3], expected: [] },
      { args: [[1, 2, 3], 0], expected: [], hidden: true },
      { args: [[1, 2, 3], 5], expected: [[1, 2, 3]], hidden: true },
    ],
  },
];

export function problemsForTopic(topicId: string): CodeProblem[] {
  return CODE_PROBLEMS.filter((p) => p.topicId === topicId);
}
