import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import BossPage, { metadata as bossMeta } from "@/app/campaign/boss/page";
import CampaignPage, { metadata as campaignMeta } from "@/app/campaign/page";
import ReviewPage, { metadata as reviewMeta } from "@/app/campaign/review/page";
import RoomPage, { metadata as roomMeta } from "@/app/campaign/room/page";
import SummonPage, { metadata as summonMeta } from "@/app/summon/page";
import { GameProvider } from "@/components/game/GameProvider";
import { SiteHeader } from "@/components/game/SiteHeader";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("page wrappers", () => {
  it.each([
    ["summon", SummonPage, summonMeta, "The summoning circle"],
    ["campaign", CampaignPage, campaignMeta, "No quest yet"],
    ["room", RoomPage, roomMeta, "No quest yet"],
    ["boss", BossPage, bossMeta, "No quest yet"],
    ["review", ReviewPage, reviewMeta, "No quest yet"],
  ])("%s renders and sets a title", async (_name, Page, meta, text) => {
    window.localStorage.clear();
    render(<GameProvider><Page /></GameProvider>);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(String(meta.title)).toContain("QuestHire");
  });
});

describe("site header", () => {
  it("links to the main areas", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Dungeon map" })).toHaveAttribute("href", "/campaign");
    expect(screen.getByRole("link", { name: "New quest" })).toHaveAttribute("href", "/summon");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "QuestHire" })).toHaveAttribute("href", "/");
  });
});
