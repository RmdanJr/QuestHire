"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { localIsoDate } from "@/lib/game/dates";
import { loadCampaign, saveCampaign } from "@/lib/game/storage";
import type { Campaign } from "@/lib/game/types";

type GameContextValue = {
  /** False until the saved campaign has been read from the browser. */
  ready: boolean;
  campaign: Campaign | null;
  today: string;
  update: (change: (current: Campaign) => Campaign) => void;
  start: (campaign: Campaign) => void;
  reset: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

/**
 * Line a loaded save up with the current content. The content bank loads in its own chunk, and only when
 * there is a save, so pages without a campaign never download it. If the chunk fails, the save is used as it is.
 */
async function withCurrentContent(saved: Campaign | null, today: string): Promise<Campaign | null> {
  if (!saved) return null;
  try {
    const { syncWithContent } = await import("@/lib/game/campaign");
    return syncWithContent(saved, today);
  } catch {
    return saved;
  }
}

export function GameProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("1970-01-01");

  useEffect(() => {
    // Browser storage can only be read after hydration. Old saves are migrated by loadCampaign.
    let active = true;
    const now = localIsoDate();
    const saved = loadCampaign(window.localStorage);
    const show = (loaded: Campaign | null) => {
      if (!active) return;
      setCampaign(loaded);
      setToday(now);
      setReady(true);
    };
    // If lining up with the content fails anyway, play the save as it is.
    withCurrentContent(saved, now).then(show, () => show(saved));
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((next: Campaign | null) => {
    setCampaign(next);
    saveCampaign(window.localStorage, next);
  }, []);

  const value = useMemo<GameContextValue>(
    () => ({
      ready,
      campaign,
      today,
      update: (change) => {
        if (campaign) commit(change(campaign));
      },
      start: (c) => commit(c),
      reset: () => commit(null),
    }),
    [ready, campaign, today, commit],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside GameProvider");
  return ctx;
}
