import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { GameProvider } from "@/components/game/GameProvider";
import { ALL_TOPICS } from "@/lib/content";
import { createCampaign } from "@/lib/game/campaign";
import { STORAGE_KEY } from "@/lib/game/storage";
import type { Campaign, InterviewType, Question } from "@/lib/game/types";
import { localIsoDate } from "@/lib/game/dates";

export const TODAY = localIsoDate();

export function makeCampaign(type: InterviewType = "behavioral", over: Partial<Campaign> = {}): Campaign {
  const date = new Date();
  date.setDate(date.getDate() + 6);
  return {
    ...createCampaign({
      id: "test", company: "Globex", role: "Backend Engineer", type, interviewDate: localIsoDate(date),
      jdText: "", skills: ["TypeScript"], today: TODAY,
    }),
    ...over,
  };
}

export function seed(campaign: Campaign | null) {
  window.localStorage.clear();
  if (campaign) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(campaign));
}

export function saved(): Campaign {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Campaign;
}

export function renderGame(ui: ReactElement) {
  return render(<GameProvider>{ui}</GameProvider>);
}

function currentQuestion(): Question {
  const prompt = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent).find((t) =>
    ALL_TOPICS.some((topic) => topic.questions.some((q) => q.prompt === t)),
  );
  const q = ALL_TOPICS.flatMap((t) => t.questions).find((x) => x.prompt === prompt);
  if (!q) throw new Error("No question on screen");
  return q;
}

/** Click an answer. `correct: false` picks a wrong option. */
export async function answerQuestion(user: ReturnType<typeof userEvent.setup>, correct = true) {
  const q = currentQuestion();
  const index = correct ? q.answer : (q.answer + 1) % 4;
  const list = screen.getByRole("list");
  const button = within(list).getAllByRole("button")[index];
  await user.click(button);
  return q;
}

export async function clickButton(user: ReturnType<typeof userEvent.setup>, name: RegExp | string) {
  await user.click(await screen.findByRole("button", { name }));
}
