"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { GrimoirePanel } from "@/components/ui";
import type { Campaign } from "@/lib/game/types";
import { useGame } from "./GameProvider";

/** Waits for the save to load and sends players without a campaign to the summoning circle. */
export function CampaignGuard({ children }: Readonly<{ children: (campaign: Campaign, today: string) => ReactNode }>) {
  const { ready, campaign, today } = useGame();
  if (!ready) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <output className="block text-parchment-dim">Lighting the candles...</output>
      </main>
    );
  }
  if (!campaign) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <GrimoirePanel title="No quest yet">
          <p className="text-parchment">The crypt is empty. Summon a campaign first.</p>
          <Link href="/summon" className="mt-4 inline-block text-candle underline">Go to the summoning circle</Link>
        </GrimoirePanel>
      </main>
    );
  }
  return <>{children(campaign, today)}</>;
}
