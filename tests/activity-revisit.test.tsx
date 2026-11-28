import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewClient } from "@/app/campaign/review/ReviewClient";
import { RoomClient } from "@/app/campaign/room/RoomClient";
import { SummonClient } from "@/app/summon/SummonClient";
import { GameProvider } from "@/components/game/GameProvider";
import { getTopic } from "@/lib/content";
import { orderedTopics } from "@/lib/game/campaign";
import { answerQuestion, clickButton, makeCampaign, saved, seed } from "./helpers";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

/**
 * Next.js with cacheComponents hides a route in React <Activity> on navigation and shows the same
 * instance again later. These tests do exactly that: hide, then show, and expect fresh content.
 */
function harness(page: ReactNode) {
  const ui = (mode: "visible" | "hidden") => (
    <GameProvider>
      <Activity mode={mode}>{page}</Activity>
    </GameProvider>
  );
  const view = render(ui("visible"));
  return {
    async leaveAndComeBack() {
      await act(async () => view.rerender(ui("hidden")));
      await act(async () => view.rerender(ui("visible")));
    },
  };
}

beforeEach(() => {
  push.mockClear();
  seed(null);
});

describe("revisiting a route kept alive by Activity", () => {
  it("opens the next room after the previous one was cleared, without a reload", async () => {
    const user = userEvent.setup();
    const c = makeCampaign("behavioral");
    const [first, second] = orderedTopics(c).map((t) => t.id);
    seed({ ...c, topics: c.topics.map((t) => (t.id === first ? { ...t, stage: "check" as const, mastery: 80 } : t)) });
    const app = harness(<RoomClient />);

    await screen.findByText(/Mastery check:/);
    for (let i = 0; i < 3; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 2 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /claim the room/i);
    expect(await screen.findByText("Room cleared")).toBeInTheDocument();
    expect(saved().topics.find((t) => t.id === first)?.stage).toBe("cleared");

    await app.leaveAndComeBack();

    expect(screen.queryByText("Room cleared")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: getTopic(second)!.name })).toBeInTheDocument();
    expect(screen.getByText(/^Scout:/)).toBeInTheDocument();
  });

  it("keeps a room in progress fresh but on the same room when nothing was cleared", async () => {
    const user = userEvent.setup();
    const c = makeCampaign("behavioral");
    const first = orderedTopics(c)[0].id;
    seed(c);
    const app = harness(<RoomClient />);
    await screen.findByText(/Scout:/);
    await answerQuestion(user, true);
    await app.leaveAndComeBack();
    expect(screen.getByRole("heading", { level: 1, name: getTopic(first)!.name })).toBeInTheDocument();
    expect(screen.getByText(/Question 1 of 5/)).toBeInTheDocument();
  });

  it("rebuilds the review chamber from the current missed list", async () => {
    const user = userEvent.setup();
    seed(makeCampaign("behavioral", { missed: ["bs-1"] }));
    const app = harness(<ReviewClient />);
    await screen.findByText("Second chances");
    await answerQuestion(user, true);
    await clickButton(user, /see the outcome/i);
    await clickButton(user, /back to the map/i);
    expect(saved().missed).toEqual([]);

    await app.leaveAndComeBack();
    expect(screen.getByText("Nothing to review")).toBeInTheDocument();
  });

  it("starts the summoning circle at step 1 again, with no leftover spinner", async () => {
    const user = userEvent.setup();
    const app = harness(<SummonClient />);
    await clickButton(user, /next: the interview/i);
    expect(screen.getByText(/Step 2 of 3/)).toBeInTheDocument();
    await app.leaveAndComeBack();
    expect(screen.getByText(/Step 1 of 3/)).toBeInTheDocument();
  });
});
