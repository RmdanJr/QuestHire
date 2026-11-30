import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CampaignClient } from "@/app/campaign/CampaignClient";
import { RoomClient } from "@/app/campaign/room/RoomClient";
import { SummonClient } from "@/app/summon/SummonClient";
import { availableTopics, orderedTopics } from "@/lib/game/campaign";
import { STORAGE_KEY } from "@/lib/game/storage";
import { answerQuestion, clickButton, makeCampaign, renderGame, saved, seed } from "./helpers";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

/** A campaign saved by the version before the planner (generated with that code, kept as a fixture). */
const v1Save = readFileSync(path.join(import.meta.dirname, "fixtures/campaign/v1-save.json"), "utf8");

function isoInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

beforeEach(() => {
  push.mockClear();
  seed(null);
});

describe("summoning circle: daily practice time", () => {
  it("asks for the daily time, previews what fits and stores it in the campaign", async () => {
    const user = userEvent.setup();
    renderGame(<SummonClient />);
    await clickButton(user, /next: the interview/i);
    await user.type(screen.getByLabelText(/company \(the boss door\)/i), "Hooli");
    await user.type(screen.getByLabelText(/role \(your costume\)/i), "Engineer");
    await user.clear(screen.getByLabelText(/interview date/i));
    await user.type(screen.getByLabelText(/interview date/i), isoInDays(1));
    const daily = screen.getByLabelText(/daily practice time/i);
    expect(daily).toHaveValue("30");
    expect(daily).toHaveAccessibleDescription(/rooms that fit the days left/);
    await user.selectOptions(daily, "15");

    await clickButton(user, /next: review/i);
    expect(screen.getByText("15 minutes")).toBeInTheDocument();
    expect(screen.getByText(/fits 1 room into 1 day at 15 minutes a day/)).toBeInTheDocument();
    expect(screen.getByText(/Extra practice outside the plan: 2 rooms/)).toBeInTheDocument();
    await clickButton(user, "Summon the gate");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/campaign"), { timeout: 4000 });
    const campaign = saved();
    expect(campaign).toMatchObject({ version: 2, minutesPerDay: 15, oil: 0, bossCandles: 0, haunts: [] });
    expect(orderedTopics(campaign)).toHaveLength(1);
    expect(availableTopics(campaign)).toHaveLength(2);
  });

  it("offers hour-long choices and says when everything fits", async () => {
    const user = userEvent.setup();
    renderGame(<SummonClient />);
    await clickButton(user, /next: the interview/i);
    await user.type(screen.getByLabelText(/company \(the boss door\)/i), "Hooli");
    await user.type(screen.getByLabelText(/role \(your costume\)/i), "Engineer");
    await user.selectOptions(screen.getByLabelText(/daily practice time/i), "90");
    await clickButton(user, /next: review/i);
    expect(screen.getByText("1.5 hours")).toBeInTheDocument();
    expect(screen.getByText(/fits 3 rooms into 6 days at 1.5 hours a day\.$/)).toBeInTheDocument();
  });
});

describe("saves from before the planner", () => {
  it("show the map and keep the room in progress playable", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(STORAGE_KEY, v1Save);
    const map = renderGame(<CampaignClient />);
    expect(await screen.findByRole("heading", { level: 1, name: /Backend Engineer at Globex/ })).toBeInTheDocument();
    expect(screen.getByText(/3 missed questions wait/)).toBeInTheDocument();
    map.unmount();

    renderGame(<RoomClient />);
    await screen.findByText(/Mastery check:/);
    for (let i = 0; i < 3; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 2 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /claim the room/i);
    expect(await screen.findByText("Room cleared")).toBeInTheDocument();
    const after = saved();
    expect(after.version).toBe(2);
    expect(after.topics.find((t) => t.id === "algo-hashing")?.stage).toBe("cleared");
    expect(after.haunts.map((h) => h.id)).toEqual(after.missed);
  });

  it("drop a room the content no longer has, so it cannot keep the boss door shut", async () => {
    const c = makeCampaign("behavioral");
    const cleared = c.topics.map((t) => ({ ...t, stage: "cleared" as const, mastery: 90 }));
    seed({
      ...c,
      topics: [...cleared, { ...cleared[0], id: "ghost-room", stage: "scout", mastery: 0 }],
      plan: [...c.plan, { day: 6, topicIds: ["ghost-room"] }],
    });
    renderGame(<CampaignClient />);
    expect(await screen.findByRole("button", { name: "Open the door" })).toBeInTheDocument();
    expect(screen.queryByText("ghost-room")).not.toBeInTheDocument();
  });
});
