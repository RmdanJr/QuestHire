import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameProvider, useGame } from "@/components/game/GameProvider";
import { STORAGE_KEY } from "@/lib/game/storage";

const v1Save = readFileSync(path.join(import.meta.dirname, "fixtures/campaign/v1-save.json"), "utf8");

/** The v1 save plus a room the current content does not have. */
function staleSave(): string {
  const save = JSON.parse(v1Save);
  save.topics.push({ ...save.topics[1], id: "ghost-room" });
  return JSON.stringify(save);
}

function Probe() {
  const { ready, campaign } = useGame();
  if (!ready) return <p>Loading</p>;
  return <p>{campaign ? `${campaign.company}, version ${campaign.version}, ${campaign.topics.length} topics` : "No quest"}</p>;
}

const renderProbe = () => render(<GameProvider><Probe /></GameProvider>);

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.doUnmock("@/lib/game/campaign"));

describe("GameProvider loading a save", () => {
  it("starts without a quest when nothing is saved", async () => {
    renderProbe();
    expect(await screen.findByText("No quest")).toBeInTheDocument();
  });

  it("migrates a version 1 save and lines it up with the current content", async () => {
    window.localStorage.setItem(STORAGE_KEY, staleSave());
    renderProbe();
    expect(await screen.findByText("Globex, version 2, 3 topics")).toBeInTheDocument();
  });

  it("keeps the save as it is when the content cannot be loaded", async () => {
    vi.doMock("@/lib/game/campaign", () => {
      throw new Error("chunk failed to load");
    });
    window.localStorage.setItem(STORAGE_KEY, staleSave());
    renderProbe();
    expect(await screen.findByText("Globex, version 2, 4 topics")).toBeInTheDocument();
  });
});
