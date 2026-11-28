"use client";

import Link from "next/link";
import { useState } from "react";
import { Art } from "@/components/art/Art";
import { SceneBackground } from "@/components/art/SceneBackground";
import { useGame } from "@/components/game/GameProvider";
import { useSound } from "@/components/sound/SoundProvider";
import { CampaignGuard } from "@/components/game/Guard";
import { useVisitKey } from "@/components/game/useVisitKey";
import { QuizBattle } from "@/components/game/QuizBattle";
import { GrimoirePanel, MoonMeter, RuneButton } from "@/components/ui";
import { guardianArt } from "@/lib/art";
import { getTopic } from "@/lib/content";
import { BOSS_HP, composeBoss } from "@/lib/game/boss";
import { bossUnlocked, finishBoss } from "@/lib/game/campaign";
import { readiness } from "@/lib/game/readiness";
import { GUARDIANS, improvementReport } from "@/lib/game/report";
import type { BossReport, Campaign, Question } from "@/lib/game/types";

export function BossClient() {
  // Fresh on every visit: Next.js keeps hidden routes mounted with their old state.
  const visit = useVisitKey();
  return <CampaignGuard>{(campaign, today) => <Boss key={visit} campaign={campaign} today={today} />}</CampaignGuard>;
}

function Boss({ campaign, today }: Readonly<{ campaign: Campaign; today: string }>) {
  const { update } = useGame();
  const { play } = useSound();
  const [fight, setFight] = useState<number | null>(null);
  const [report, setReport] = useState<BossReport | null>(campaign.boss);
  const guardian = GUARDIANS[campaign.type];

  const [composed] = useState(() => {
    const ready = readiness(campaign.topics, today);
    const pools = campaign.topics.map((t) => ({
      topicId: t.id,
      weight: t.weight,
      questions: getTopic(t.id)?.questions ?? [],
      seen: t.seen,
    }));
    return composeBoss(pools, ready);
  });

  if (!bossUnlocked(campaign)) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <SceneBackground id="bg-boss" />
        <GrimoirePanel title="The door is sealed">
          <p className="text-parchment">Clear every room before facing {campaign.company}.</p>
          <Link href="/campaign" className="mt-4 inline-block text-candle underline">Back to the map</Link>
        </GrimoirePanel>
      </main>
    );
  }

  const questions: Question[] = composed.map((c) => c.question);

  if (fight !== null) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <SceneBackground id="bg-boss" />
        <h1 className="mb-2 text-3xl font-bold text-candle">{guardian.name}</h1>
        <p className="mb-6 text-parchment-dim">Guarding the door of {campaign.company}.</p>
        <QuizBattle
          key={fight}
          title="The final boss"
          questions={questions}
          maxHp={BOSS_HP}
          taunt={guardian.taunt}
          portrait={guardianArt(campaign.type)}
          finishLabel="See the report"
          onFinish={(state) => {
            const byTopic = new Map<string, { correct: number; total: number }>();
            for (const entry of state.log) {
              const topicId = composed.find((c) => c.question.id === entry.questionId)?.topicId ?? "unknown";
              const row = byTopic.get(topicId) ?? { correct: 0, total: 0 };
              byTopic.set(topicId, { correct: row.correct + (entry.correct ? 1 : 0), total: row.total + 1 });
            }
            const next: BossReport = {
              won: state.status === "won",
              correct: state.correct,
              total: state.log.length,
              perTopic: [...byTopic.entries()].map(([topicId, v]) => ({ topicId, ...v })),
              finishedOn: today,
            };
            update((c) => finishBoss(c, next, state.xp + (next.won ? 100 : 0), state.missed, today));
            setReport(next);
            setFight(null);
          }}
        />
      </main>
    );
  }

  const lines = report ? improvementReport(report) : [];

  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <SceneBackground id="bg-boss" />
      <Link href="/campaign" className="text-sm text-parchment-dim underline hover:text-candle">Back to the map</Link>
      <h1 className="mt-3 text-3xl font-bold text-candle">The door of {campaign.company}</h1>
      <GrimoirePanel title={guardian.name} className="mt-6">
        <Art id={guardianArt(campaign.type)} className="float-right mb-3 ml-4 w-32 sm:w-40" eager />
        <p className="italic text-rune">&ldquo;{guardian.taunt}&rdquo;</p>
        <p className="mt-3 text-parchment">
          {composed.length} questions drawn from every room, weighted toward what the job description asks for. You have {BOSS_HP} candles.
        </p>
        <RuneButton className="mt-4" onClick={() => { play("door"); setFight((n) => (n ?? 0) + 1); }}>
          {report ? "Fight again" : "Face the boss"}
        </RuneButton>
      </GrimoirePanel>

      {report ? (
        <GrimoirePanel title={report.won ? "Victory: readiness report" : "Defeat: readiness report"} className="mt-6">
          <Art id={report.won ? "victory" : "defeat"} className="mb-4" />
          <div className="flex items-center gap-6">
            <MoonMeter value={report.total === 0 ? 0 : (report.correct / report.total) * 100} label="Boss fight score" size={72} />
            <output className="block text-parchment">
              {report.won ? "The guardian falls." : "The guardian stands."} You answered {report.correct} of {report.total} correctly.
            </output>
          </div>
          <h3 className="mt-6 text-lg font-semibold text-candle">What to improve before the real interview</h3>
          <ul className="mt-2 grid gap-3">
            {lines.map((l) => (
              <li key={l.topicId} className="rounded-md border border-crypt-border p-3">
                <p className="text-parchment"><span className="font-semibold">{l.name}</span> · {l.percent}%</p>
                <p className="text-sm text-parchment-dim">{l.advice}</p>
              </li>
            ))}
          </ul>
        </GrimoirePanel>
      ) : null}
    </main>
  );
}
