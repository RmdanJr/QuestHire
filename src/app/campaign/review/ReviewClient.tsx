"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SceneBackground } from "@/components/art/SceneBackground";
import { useGame } from "@/components/game/GameProvider";
import { CampaignGuard } from "@/components/game/Guard";
import { useVisitKey } from "@/components/game/useVisitKey";
import { QuizBattle } from "@/components/game/QuizBattle";
import { GrimoirePanel } from "@/components/ui";
import { getQuestion } from "@/lib/content";
import { finishReview } from "@/lib/game/campaign";
import type { Campaign, Question } from "@/lib/game/types";

export function ReviewClient() {
  // Fresh on every visit: Next.js keeps hidden routes mounted with their old state.
  const visit = useVisitKey();
  return <CampaignGuard>{(campaign, today) => <Review key={visit} campaign={campaign} today={today} />}</CampaignGuard>;
}

function Review({ campaign, today }: Readonly<{ campaign: Campaign; today: string }>) {
  const { update } = useGame();
  const router = useRouter();
  const [questions] = useState<Question[]>(() =>
    campaign.missed.map((id) => getQuestion(id)).filter((q): q is Question => q !== undefined).slice(0, 6),
  );

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <SceneBackground id="bg-review" />
      <Link href="/campaign" className="text-sm text-parchment-dim underline hover:text-candle">Back to the map</Link>
      <h1 className="mt-3 mb-6 text-3xl font-bold text-candle">Review chamber</h1>
      {questions.length === 0 ? (
        <GrimoirePanel title="Nothing to review">
          <p className="text-parchment">You have no missed questions. Go back to the map.</p>
        </GrimoirePanel>
      ) : (
        <QuizBattle
          title="Second chances"
          questions={questions}
          maxHp={3}
          onFinish={(state) => {
            update((c) => finishReview(c, state, today));
            router.push("/campaign");
          }}
          finishLabel="Back to the map"
        />
      )}
    </main>
  );
}
