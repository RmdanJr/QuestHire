import type { TopicDef } from "@/lib/game/types";
import { mc, scroll } from "./helpers";

export const behavioralTopics: TopicDef[] = [
  {
    id: "beh-star",
    type: "behavioral",
    kind: "quiz",
    name: "The STAR Method",
    blurb: "Structure stories: Situation, Task, Action, Result.",
    keywords: ["leadership", "ownership", "impact", "deliver", "initiative"],
    lore: [
      scroll(1, "Four beats", "Situation and Task in two sentences, Action in most of the answer, Result at the end with a number."),
      scroll(2, "I, not we", "Interviewers score what you did. Say 'I' for your actions and 'we' for the team outcome."),
      scroll(3, "Close the loop", "End with the result and one lesson. Practice one story you can bend to many questions."),
    ],
    questions: [
      mc("bs-1", 1, "What does STAR stand for?", "Situation, Task, Action, Result", ["Skill, Team, Action, Review", "Story, Time, Answer, Rating", "Setup, Tools, Approach, Review"], "It is the standard behavioral answer frame."),
      mc("bs-2", 1, "Which part should take the most time?", "Action", ["Situation", "Task", "Small talk"], "Your actions are what is being evaluated."),
      mc("bs-3", 2, "Which sentence is best for the Result?", "Latency dropped 40% and support tickets fell by half", ["It went fine", "Everyone was happy", "I think it worked"], "Specific, measurable outcomes."),
      mc("bs-4", 2, "Describing a team win, you should:", "Say what you personally did", ["Only say we", "Claim all credit", "Stay vague"], "Be clear about your own contribution."),
      mc("bs-5", 3, "One prepared story must answer many questions. What helps most?", "Pick a rich story and emphasise a different angle each time", ["Memorise it word for word", "Prepare one story per exact question", "Avoid reuse"], "A few rich stories flex across questions."),
      mc("bs-6", 3, "Your result was mixed. Best approach?", "Report it honestly and explain what you learned", ["Hide the bad part", "Exaggerate", "Change the story"], "Honesty plus learning shows maturity."),
    ],
  },
  {
    id: "beh-teamwork",
    type: "behavioral",
    kind: "quiz",
    name: "Teamwork and Conflict",
    blurb: "Show how you work with difficult situations and people.",
    keywords: ["team", "collaborat", "conflict", "mentor", "stakeholder", "cross-functional"],
    lore: [
      scroll(1, "Stay on the issue", "Describe the disagreement as a problem to solve, not a person to blame."),
      scroll(2, "Seek the other view", "Show that you listened first and understood their constraint."),
      scroll(3, "Land the outcome", "Finish with what was decided, how you disagreed and committed, and what you changed after."),
    ],
    questions: [
      mc("bt-1", 1, "A teammate disagrees with your approach. First step?", "Listen to understand their reasoning", ["Escalate to the manager", "Ignore them", "Insist harder"], "Understanding comes before persuasion."),
      mc("bt-2", 1, "How should you talk about a former colleague in a conflict story?", "Neutrally, focusing on the issue", ["Blame them", "Mock them", "Name and shame"], "Interviewers hear how you will talk about them later."),
      mc("bt-3", 2, "Two stakeholders want opposite things. Best action?", "Clarify goals and propose options with trade-offs", ["Pick the louder one", "Do nothing", "Choose randomly"], "Facilitate a decision with data."),
      mc("bt-4", 2, "'Disagree and commit' means:", "Voice your view, then support the decision", ["Never disagree", "Quietly sabotage", "Keep arguing"], "Healthy debate, then aligned execution."),
      mc("bt-5", 3, "You were wrong in a conflict. What do you say?", "I was wrong, here is what I changed afterwards", ["It was nobody's fault", "I was right really", "I avoid conflict"], "Ownership is a strong signal."),
      mc("bt-6", 3, "A teammate is underperforming. Strong answer shows:", "Early, private, supportive feedback and clear expectations", ["Public criticism", "Doing their work silently", "Reporting at once"], "Support first, escalate only if needed."),
    ],
  },
  {
    id: "beh-growth",
    type: "behavioral",
    kind: "quiz",
    name: "Failure and Growth",
    blurb: "Talk about mistakes, feedback and learning.",
    keywords: ["learn", "growth", "feedback", "adapt", "ambiguity", "failure"],
    lore: [
      scroll(1, "Pick a real failure", "Choose something with real stakes but not a character flaw. Own it in the first sentence."),
      scroll(2, "Show the fix", "What did you change in your process so it will not repeat?"),
      scroll(3, "Feedback in action", "Give an example where you received critical feedback and acted on it, with a visible result."),
    ],
    questions: [
      mc("bg-1", 1, "Asked about a failure, you should:", "Own it and explain the lesson", ["Say you never fail", "Blame the team", "Pick a trivial one"], "Credible self-awareness matters."),
      mc("bg-2", 1, "Which is a poor 'weakness' answer?", "I work too hard and care too much", ["A real skill gap and how I am improving it", "A specific habit I am fixing", "A skill I am learning"], "Fake weaknesses sound evasive."),
      mc("bg-3", 2, "How do you show you learned from a mistake?", "Describe a process change you made after it", ["Say you felt bad", "Say it will not happen", "Change topic"], "Behavior change is the evidence."),
      mc("bg-4", 2, "Receiving critical feedback, a good story shows:", "You listened, acted and the result improved", ["You argued", "You ignored it", "You cried"], "Feedback responses are scored on action."),
      mc("bg-5", 3, "Asked about working in ambiguity, best structure?", "How you clarified goals, made assumptions explicit and iterated", ["I ask my manager everything", "I wait for specs", "I avoid it"], "Show how you create clarity."),
      mc("bg-6", 3, "You failed because of a decision you made with limited data. Strong answer:", "Explain the decision logic, the miss and the safeguard you added", ["It was impossible to know", "My manager decided", "I would not change anything"], "Decision quality under uncertainty, with a learned safeguard."),
    ],
  },
];
