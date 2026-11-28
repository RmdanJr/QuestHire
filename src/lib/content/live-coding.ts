import type { TopicDef } from "@/lib/game/types";
import { mc, scroll } from "./helpers";

export const liveCodingTopics: TopicDef[] = [
  {
    id: "live-api",
    type: "live-coding",
    kind: "quiz",
    name: "Building Small Services",
    blurb: "Structure endpoints, validation and errors.",
    keywords: ["api", "rest", "backend", "service", "node", "endpoint", "http"],
    lore: [
      scroll(1, "Shape the contract", "Decide inputs, outputs and error cases before writing the handler."),
      scroll(2, "Validate at the edge", "Check input where it enters. Return clear 4xx errors, never crash on bad data."),
      scroll(3, "Keep logic pure", "Put business rules in plain functions so they are easy to test."),
    ],
    questions: [
      mc("la-1", 1, "HTTP status for invalid client input?", "400", ["200", "500", "302"], "4xx means the client erred."),
      mc("la-2", 1, "A GET request should be:", "Safe and without side effects", ["Used to delete data", "Always cached forever", "Secret"], "GET reads, it does not change state."),
      mc("la-3", 2, "Where should input validation happen?", "At the boundary where data enters", ["Only in the database", "Never", "Only in the UI"], "Reject bad data early."),
      mc("la-4", 2, "Idempotent PUT means:", "Repeating it leaves the same final state", ["It can only run once", "It is slow", "It deletes data"], "Retries are safe."),
      mc("la-5", 3, "Best way to structure a small service for live coding?", "Pure functions for logic, a thin handler for I/O", ["One giant function", "Logic inside the router file only", "Global mutable state everywhere"], "Separation makes testing and talking easy."),
      mc("la-6", 3, "Handling an unexpected error in a handler:", "Return a safe 500 and log details internally", ["Return the stack trace", "Crash the server", "Ignore it"], "Do not leak internals."),
    ],
  },
  {
    id: "live-testing",
    type: "live-coding",
    kind: "quiz",
    name: "Tests and Debugging",
    blurb: "Write quick tests and find bugs under pressure.",
    keywords: ["test", "tdd", "debug", "quality", "review", "unit"],
    lore: [
      scroll(1, "Test the happy path first", "One passing example proves the shape; then add edge cases."),
      scroll(2, "Debug methodically", "Reproduce, narrow down, form a hypothesis, check it. Say each step aloud."),
      scroll(3, "Read the error", "Read the full message and stack trace before changing code."),
    ],
    questions: [
      mc("lt-1", 1, "First step when you hit a bug?", "Reproduce it reliably", ["Rewrite everything", "Blame the framework", "Ignore it"], "You cannot fix what you cannot repeat."),
      mc("lt-2", 1, "A unit test should be:", "Fast and independent of other tests", ["Slow and shared-state", "Manual", "Random"], "Isolation keeps results trustworthy."),
      mc("lt-3", 2, "Which test case is often forgotten?", "Empty or null input", ["Everything works", "Large happy path", "The weather"], "Edges catch real bugs."),
      mc("lt-4", 2, "While debugging live, you should:", "Narrate your hypothesis and check it", ["Silently change code", "Randomly delete lines", "Give up"], "The interviewer judges your process."),
      mc("lt-5", 3, "A test fails intermittently. Likely cause?", "Shared state, timing or randomness", ["Solar flares", "A typo in the test name", "A wrong font"], "Flaky tests hide hidden dependencies."),
      mc("lt-6", 3, "Best response when tests pass but behaviour seems wrong?", "Add a test that captures the missing case", ["Delete the tests", "Assume it is fine", "Rewrite in another language"], "Tests should describe intended behaviour."),
    ],
  },
  {
    id: "live-build",
    type: "live-coding",
    kind: "code",
    name: "Build and Defend",
    blurb: "Implement a small feature, then explain your design.",
    keywords: ["pair", "implement", "feature", "refactor", "clean code", "maintain"],
    lore: [
      scroll(1, "Start simple", "Get a working version first, then improve naming and structure."),
      scroll(2, "Talk while typing", "Share your plan and trade-offs so the interviewer can follow."),
      scroll(3, "Defend, do not defend", "Explain why you chose this design, and welcome alternatives."),
    ],
    questions: [
      mc("lb-1", 1, "In live coding, a good first move is:", "Plan out loud, then implement the simplest version", ["Write the perfect solution silently", "Ask to skip", "Copy from memory"], "Interviewers evaluate communication and approach."),
      mc("lb-2", 2, "Interviewer suggests a different approach. You:", "Weigh it openly and discuss trade-offs", ["Dismiss it", "Ignore it", "Agree blindly"], "Collaboration is scored."),
      mc("lb-3", 2, "Naming matters because:", "Readers understand intent faster", ["It saves memory", "It speeds code", "It hides bugs"], "Clear names reduce explanation."),
      mc("lb-4", 3, "Asked 'why this design?' you should:", "State the constraints, alternatives and the trade-off you chose", ["Say it just works", "Say it is the only way", "Say you copied it"], "Reasoned choices demonstrate seniority."),
    ],
  },
];
