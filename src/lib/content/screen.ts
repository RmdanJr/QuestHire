import type { TopicDef } from "@/lib/game/types";
import { mc, scroll } from "./helpers";

export const screenTopics: TopicDef[] = [
  {
    id: "screen-pitch",
    type: "screen",
    kind: "quiz",
    name: "The Opening Pitch",
    blurb: "Introduce yourself in under two minutes.",
    keywords: ["communication", "collaborat", "stakeholder"],
    lore: [
      scroll(1, "Shape of a pitch", "Open with who you are now, then two proof points, then why this role. Aim for 60 to 90 seconds."),
      scroll(2, "Proof beats adjectives", "Replace 'hard-working' with a result: 'cut build time from 20 to 8 minutes'. Numbers stick."),
      scroll(3, "Tailor it", "Echo two words from the job description in your pitch so the screener hears a match immediately."),
    ],
    questions: [
      mc("sp-1", 1, "How long should a 'tell me about yourself' answer usually be?", "60 to 90 seconds", ["10 seconds", "5 minutes", "As long as it takes to cover your whole career"], "A screener wants a focused summary, not a biography."),
      mc("sp-2", 1, "What should a pitch open with?", "Your current role and strongest strength", ["Your childhood", "Your salary expectations", "A list of every employer"], "Start with the present, then back it up."),
      mc("sp-3", 2, "Which line is the strongest proof point?", "I cut deploy time from 20 to 8 minutes", ["I am a hard worker", "I love teamwork", "I am passionate about quality"], "A measurable result is credible; adjectives are not."),
      mc("sp-4", 2, "Why mention two words from the job description?", "It shows you read it and match the need", ["It fills time", "Recruiters require exact quotes", "It hides gaps in your resume"], "Tailoring makes the match obvious in seconds."),
      mc("sp-5", 3, "Your resume has a 6-month gap. Best handling in the pitch?", "State it briefly and pivot to what you learned or built", ["Skip the topic and hope nobody notices", "Apologise at length", "Blame a former manager"], "Brief honesty followed by forward focus builds trust."),
      mc("sp-6", 3, "A recruiter interrupts after 30 seconds. What do you do?", "Adapt: answer their follow-up and keep the pitch flexible", ["Restart from the top", "Finish your script regardless", "Stay silent"], "A pitch is a conversation opener, not a recital."),
    ],
  },
  {
    id: "screen-motivation",
    type: "screen",
    kind: "quiz",
    name: "Why Us, Why You",
    blurb: "Explain your interest in the company and the role.",
    keywords: ["mission", "culture", "values", "product", "customer"],
    lore: [
      scroll(1, "Do the homework", "Read the company's product page and one recent announcement. Mention one specific thing."),
      scroll(2, "Connect to yourself", "Link what the company does to something you have done or care about. The link is the answer."),
      scroll(3, "Avoid the traps", "Never answer 'the money' or 'I need a job'. Talk about the problem the team solves."),
    ],
    questions: [
      mc("sm-1", 1, "What is a good reason to give for wanting the job?", "A specific product or problem that interests you", ["The commute", "Nothing else was available", "The pay only"], "Specific interest shows real motivation."),
      mc("sm-2", 1, "How should you prepare for 'why this company'?", "Read the product page and a recent announcement", ["Memorise the stock price", "Ask the recruiter to answer for you", "Skip preparation"], "Two minutes of reading gives you a real detail."),
      mc("sm-3", 2, "Which answer links company and candidate best?", "Your logistics platform is the kind of scale problem I solved at my last job", ["I like big companies", "You are famous", "I want to grow"], "A concrete link beats generic praise."),
      mc("sm-4", 2, "What do screeners listen for in motivation answers?", "Whether you will stay engaged and fit the role", ["Flattery", "Length", "Humour"], "They are screening for fit and retention."),
      mc("sm-5", 3, "You are interviewing at several firms. The recruiter asks if so. Best reply?", "Yes, and this role is a priority because of <specific reason>", ["No, only you", "I will not say", "Yes, whichever pays more"], "Honest, with a reason this role stands out."),
      mc("sm-6", 3, "The role differs slightly from your recent work. How do you frame it?", "Name the overlap and the skill you are eager to grow", ["Say the gap does not matter", "Say you are overqualified", "Avoid mentioning it"], "Own the difference and show direction."),
    ],
  },
  {
    id: "screen-logistics",
    type: "screen",
    kind: "quiz",
    name: "Salary, Notice and Questions",
    blurb: "Handle compensation, timing and your own questions.",
    keywords: ["salary", "compensation", "remote", "relocation", "visa", "notice"],
    lore: [
      scroll(1, "Know your range", "Research the market range before the call and have a number you can defend."),
      scroll(2, "Timing", "State your notice period and availability plainly. Do not promise what you cannot deliver."),
      scroll(3, "Ask back", "Prepare two questions about the team and the process. It signals interest and gives you information."),
    ],
    questions: [
      mc("sl-1", 1, "When should you research salary ranges?", "Before the screening call", ["After receiving an offer", "Never", "During the call"], "Preparation avoids anchoring too low."),
      mc("sl-2", 1, "A good question to ask a recruiter is:", "What does the process look like from here?", ["How much sick leave can I skip?", "Can I leave early on Fridays?", "Is the boss nice?"], "Process questions show interest and give you the timeline."),
      mc("sl-3", 2, "Asked for your current salary where it is allowed to decline, you should:", "Redirect to the range you are targeting", ["Lie upward", "Refuse to continue", "Give a random number"], "Anchoring on target range protects you."),
      mc("sl-4", 2, "Your notice period is 2 months. You say:", "My notice is two months, with some flexibility to discuss", ["I can start tomorrow", "Notice does not matter", "I will decide later"], "Be honest and note flexibility if real."),
      mc("sl-5", 3, "The recruiter's range is below your target. Best move?", "Share your target with reasons and ask if there is flexibility", ["Accept immediately", "Hang up", "Insist without reasons"], "Calm, reasoned negotiation keeps the door open."),
      mc("sl-6", 3, "Asked about relocation or visa needs you have, you should:", "State the situation clearly and early", ["Hide it until the offer", "Guess the answer", "Say it is not an issue"], "Surprises late in the process cost everyone time."),
    ],
  },
];
