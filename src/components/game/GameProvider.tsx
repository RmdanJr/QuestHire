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

export function GameProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("1970-01-01");

  useEffect(() => {
    // Reading browser storage has to happen after hydration, so state is set from an effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    setCampaign(loadCampaign(window.localStorage));
    setToday(localIsoDate());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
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
