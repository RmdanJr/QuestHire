import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BossClient } from "@/app/campaign/boss/BossClient";
import { CampaignClient } from "@/app/campaign/CampaignClient";
import { ReviewClient } from "@/app/campaign/review/ReviewClient";
import { RoomClient } from "@/app/campaign/room/RoomClient";
import { SummonClient } from "@/app/summon/SummonClient";
import { bossUnlocked } from "@/lib/game/campaign";
import { answerQuestion, clickButton, makeCampaign, renderGame, saved, seed } from "./helpers";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  push.mockClear();
  seed(null);
});

describe("route guard", () => {
  it("sends players without a quest to the summoning circle", async () => {
    renderGame(<CampaignClient />);
    expect(await screen.findByRole("link", { name: /summoning circle/i })).toHaveAttribute("href", "/summon");
  });
});

describe("summoning circle", () => {
  it("walks the wizard, reads the invite, edits skills and creates a campaign", async () => {
    const user = userEvent.setup();
    renderGame(<SummonClient />);

    await user.type(await screen.findByLabelText(/paste the text/i), "I write TypeScript and Python on AWS.");
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Python" }));
    expect(screen.queryByText("Python")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Add a skill"), "Leadership{Enter}");
    expect(screen.getByText("Leadership")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Add a skill"), "typescript{Enter}");
    expect(screen.getAllByText("TypeScript")).toHaveLength(1);
    await clickButton(user, /next: the interview/i);

    expect(screen.getByRole("button", { name: /next: review/i })).toBeDisabled();
    await user.type(screen.getByLabelText(/paste the invite/i), "Please join a system design interview at Globex Corp on 2099-01-01.");
    await user.click(screen.getByRole("button", { name: "Read the invite" }));
    expect(screen.getByText(/Found: company, date, interview type/)).toBeInTheDocument();
    expect(screen.getByLabelText(/interview date/i)).toHaveAttribute("aria-invalid", "true");

    await user.clear(screen.getByLabelText(/interview date/i));
    const date = new Date();
    date.setDate(date.getDate() + 5);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    await user.type(screen.getByLabelText(/interview date/i), iso);
    await user.type(screen.getByLabelText(/role \(your costume\)/i), "Staff Engineer");
    await user.type(screen.getByLabelText(/job description/i), "We need Redis and Postgres experience.");
    await clickButton(user, /next: review/i);
    expect(screen.getByText("Staff Engineer")).toBeInTheDocument();
    await clickButton(user, "Summon the gate");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/campaign"), { timeout: 4000 });
    const campaign = saved();
    expect(campaign).toMatchObject({ company: "Globex Corp", role: "Staff Engineer", type: "system-design" });
    expect(campaign.skills).toEqual(expect.arrayContaining(["TypeScript", "Leadership"]));
    expect(campaign.topics).toHaveLength(3);
  });

  it("reads PDF/DOCX/TXT uploads, rejects bad files, explains unreadable invites and warns about replacing a quest", async () => {
    const user = userEvent.setup({ applyAccept: false });
    seed(makeCampaign());
    renderGame(<SummonClient />);
    expect(await screen.findByRole("note")).toHaveTextContent(/replaces it/);
    const upload = () => screen.getByLabelText(/upload your resume/i);
    await user.upload(upload(), new File(["x"], "resume.pdf", { type: "application/pdf" }));
    expect(await screen.findByText(/does not look like a real PDF/)).toBeInTheDocument();
    await user.upload(upload(), new File(["x"], "resume.doc", { type: "application/msword" }));
    expect(await screen.findByText(/Save it as .docx or PDF/)).toBeInTheDocument();
    await user.upload(upload(), new File([readFileSync(path.join(import.meta.dirname, "fixtures/resume/sample.docx"))], "cv.docx"));
    expect(await screen.findByText(/Read cv.docx/)).toBeInTheDocument();
    expect(screen.getByText("Redis")).toBeInTheDocument();
    expect((screen.getByLabelText(/paste the text/i) as HTMLTextAreaElement).value).toContain("Jane Placeholder");
    expect(upload()).toHaveValue("");
    await user.upload(upload(), new File(["Experienced with Docker and Kubernetes"], "cv.txt", { type: "text/plain" }));
    expect(await screen.findByText("Docker")).toBeInTheDocument();
    await user.upload(upload(), new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.pdf", { type: "application/pdf" }));
    expect(await screen.findByText(/larger than 5 MB/)).toBeInTheDocument();
    await clickButton(user, /next: the interview/i);
    await user.type(screen.getByLabelText(/paste the invite/i), "hello there");
    await user.click(screen.getByRole("button", { name: "Read the invite" }));
    expect(screen.getByText(/Nothing recognised/)).toBeInTheDocument();
    await clickButton(user, "Back");
    expect(screen.getByText("The wardrobe")).toBeInTheDocument();
  });
});

describe("dungeon map", () => {
  it("shows the status meters, the open room and a sealed boss door, and can abandon the quest", async () => {
    const user = userEvent.setup();
    seed(makeCampaign("behavioral", { xp: 120, streak: { count: 3, last: null }, missed: ["bs-1"] }));
    renderGame(<CampaignClient />);
    expect(await screen.findByRole("heading", { level: 1, name: /Backend Engineer at Globex/ })).toBeInTheDocument();
    expect(screen.getByText(/Sealed until every room is cleared/)).toBeInTheDocument();
    expect(screen.getByText(/1 missed question waits/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /review chamber/i })).toHaveAttribute("href", "/campaign/review");
    expect(screen.getAllByText(/Locked/)).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Enter the room" }));
    expect(push).toHaveBeenCalledWith("/campaign/room");

    await user.click(screen.getByRole("button", { name: "Abandon quest" }));
    await user.click(await screen.findByRole("button", { name: "Abandon and start over" }));
    expect(push).toHaveBeenCalledWith("/summon");
    expect(window.localStorage.getItem("questhire.campaign.v1")).toBeNull();
  });

  it("opens the boss door when every room is cleared", async () => {
    const user = userEvent.setup();
    const c = makeCampaign("behavioral");
    seed({ ...c, topics: c.topics.map((t) => ({ ...t, stage: "cleared", mastery: 90 })), boss: { won: true, correct: 7, total: 8, perTopic: [], finishedOn: "2026-11-28" } });
    renderGame(<CampaignClient />);
    expect(await screen.findByText(/Last result: victory, 7 of 8/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open the door" }));
    expect(push).toHaveBeenCalledWith("/campaign/boss");
  });
});

describe("a full topic: scout, lore, battle, mastery check", () => {
  it("clears the first room after a mixed scout", async () => {
    const user = userEvent.setup();
    seed(makeCampaign("behavioral"));
    renderGame(<RoomClient />);

    // Scout: one wrong answer, so the lore scrolls are required.
    await screen.findByText(/Scout:/);
    await answerQuestion(user, false);
    await clickButton(user, /next question/i);
    for (let i = 0; i < 3; i++) {
      await answerQuestion(user, true);
      await clickButton(user, /next question/i);
    }
    await answerQuestion(user, true);
    await clickButton(user, /see your placement/i);
    expect(screen.getByText(/The Archivist has scrolls for the gaps/)).toBeInTheDocument();
    await clickButton(user, /read the lore/i);
    expect(saved().topics.find((t) => t.stage === "lore")).toBeDefined();

    // Lore
    expect(screen.getByText(/Lore scroll 1 of/)).toBeInTheDocument();
    for (let i = 0; i < 3 && screen.queryByRole("button", { name: "Next scroll" }); i++) {
      await clickButton(user, "Next scroll");
      await clickButton(user, "Previous");
      await clickButton(user, "Next scroll");
    }
    await clickButton(user, "Go to battle");

    // Battle: all right
    await screen.findByText(/Battle:/);
    expect(screen.getByText(/Tell me about a time you failed|Describe|Tell me/)).toBeInTheDocument();
    for (let i = 0; i < 5; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 4 ? /see the outcome/i : /next question/i);
    }
    expect(screen.getByText("Victory")).toBeInTheDocument();
    await clickButton(user, /face the mastery check/i);

    // Mastery check
    await screen.findByText(/Mastery check:/);
    for (let i = 0; i < 3; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 2 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /claim the room/i);
    expect(await screen.findByText("Room cleared")).toBeInTheDocument();
    const after = saved();
    expect(after.topics.filter((t) => t.stage === "cleared")).toHaveLength(1);
    expect(after.xp).toBeGreaterThan(0);
    expect(after.streak.count).toBe(1);
    expect(after.missed.length).toBeGreaterThan(0);
  });

  it("lets a perfect scout skip the lore, and shows a lost battle without clearing", async () => {
    const user = userEvent.setup();
    seed(makeCampaign("behavioral"));
    renderGame(<RoomClient />);
    await screen.findByText(/Scout:/);
    for (let i = 0; i < 5; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 4 ? /see your placement/i : /next question/i);
    }
    expect(screen.getByText(/waves you past the lore/)).toBeInTheDocument();
    await clickButton(user, /go to battle/i);
    await screen.findByText(/Battle:/);
    for (let i = 0; i < 3; i++) {
      await answerQuestion(user, false);
      await clickButton(user, i === 2 ? /see the outcome/i : /next question/i);
    }
    expect(screen.getByText("The candles go out")).toBeInTheDocument();
    await clickButton(user, /retreat and retry/i);
    await screen.findByText(/Battle:/);
    expect(saved().topics.find((t) => t.stage === "battle")).toBeDefined();
  });

  it("says there is nothing to fight when every room is cleared", async () => {
    const c = makeCampaign("behavioral");
    seed({ ...c, topics: c.topics.map((t) => ({ ...t, stage: "cleared" })) });
    renderGame(<RoomClient />);
    expect(await screen.findByText("All rooms cleared")).toBeInTheDocument();
  });
});

describe("review chamber", () => {
  it("replays missed questions and removes the ones answered right", async () => {
    const user = userEvent.setup();
    seed(makeCampaign("behavioral", { missed: ["bs-1", "bs-2", "unknown-id"] }));
    renderGame(<ReviewClient />);
    await screen.findByText("Second chances");
    await answerQuestion(user, true);
    await clickButton(user, /next question/i);
    await answerQuestion(user, false);
    await clickButton(user, /see the outcome/i);
    await clickButton(user, /back to the map/i);
    expect(saved().missed.sort()).toEqual(["bs-2", "unknown-id"]);
    expect(push).toHaveBeenCalledWith("/campaign");
  });

  it("shows an empty state", async () => {
    seed(makeCampaign("behavioral"));
    renderGame(<ReviewClient />);
    expect(await screen.findByText("Nothing to review")).toBeInTheDocument();
  });
});

describe("boss fight", () => {
  const cleared = () => {
    const c = makeCampaign("behavioral");
    return { ...c, topics: c.topics.map((t) => ({ ...t, stage: "cleared" as const, mastery: 80 })) };
  };

  it("stays sealed until every room is cleared", async () => {
    seed(makeCampaign("behavioral"));
    renderGame(<BossClient />);
    expect(await screen.findByText("The door is sealed")).toBeInTheDocument();
  });

  it("wins the fight and shows the improvement report, then allows a rematch", async () => {
    const user = userEvent.setup();
    seed(cleared());
    renderGame(<BossClient />);
    await clickButton(user, "Face the boss");
    expect(screen.getByRole("heading", { level: 1, name: /Storyteller Wraith/ })).toBeInTheDocument();
    for (let i = 0; i < 8; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 7 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /see the report/i);
    expect(await screen.findByText("Victory: readiness report")).toBeInTheDocument();
    expect(screen.getByText("What to improve before the real interview")).toBeInTheDocument();
    const after = saved();
    expect(after.boss).toMatchObject({ won: true, correct: 8, total: 8 });
    expect(after.xp).toBeGreaterThanOrEqual(100);
    expect(bossUnlocked(after)).toBe(true);
    expect(screen.getByRole("button", { name: "Fight again" })).toBeInTheDocument();
  });

  it("records a defeat when the candles run out", async () => {
    const user = userEvent.setup();
    seed(cleared());
    renderGame(<BossClient />);
    await clickButton(user, "Face the boss");
    for (let i = 0; i < 4; i++) {
      await answerQuestion(user, false);
      await clickButton(user, i === 3 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /retreat and retry/i);
    expect(await screen.findByText("Defeat: readiness report")).toBeInTheDocument();
    expect(saved().boss?.won).toBe(false);
    expect(saved().missed.length).toBeGreaterThanOrEqual(4);
  });
});
