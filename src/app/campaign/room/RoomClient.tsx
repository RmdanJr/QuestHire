"use client";

import Link from "next/link";
import { useState } from "react";
import { CodeDuel } from "@/components/game/CodeDuel";
import { DesignStudio } from "@/components/game/DesignStudio";
import { useGame } from "@/components/game/GameProvider";
import { CampaignGuard } from "@/components/game/Guard";
import { LoreReader } from "@/components/game/LoreReader";
import { QuizBattle } from "@/components/game/QuizBattle";
import { ScoutRun } from "@/components/game/ScoutRun";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { getTopic } from "@/lib/content";
import { problemsForTopic } from "@/lib/content/problems";
import {
  battleQuestions, checkQuestions, completeScout, finishBattle, finishCheck, finishLore, finishProject, orderedTopics,
} from "@/lib/game/campaign";
import { GUARDIANS } from "@/lib/game/report";
import type { Campaign } from "@/lib/game/types";

export function RoomClient() {
  return <CampaignGuard>{(campaign, today) => <Room campaign={campaign} today={today} />}</CampaignGuard>;
}

function Shell({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Link href="/campaign" className="text-sm text-parchment-dim underline hover:text-candle">Back to the map</Link>
      <h1 className="mt-3 mb-6 text-3xl font-bold text-candle">{title}</h1>
      {children}
    </main>
  );
}

function Room({ campaign, today }: Readonly<{ campaign: Campaign; today: string }>) {
  const { update } = useGame();
  // Keep showing the room we entered even after it clears and the next one opens.
  const [roomId] = useState(() => orderedTopics(campaign).find((t) => t.stage !== "cleared")?.id ?? null);
  const [defended, setDefended] = useState(false);
  const [defendTry, setDefendTry] = useState(0);
  const [battleTry, setBattleTry] = useState(0);
  const [showLore, setShowLore] = useState(false);

  const def = roomId ? getTopic(roomId) : undefined;
  const progress = campaign.topics.find((t) => t.id === roomId);

  if (!def || !progress) {
    return (
      <Shell title="Nothing left to fight">
        <GrimoirePanel title="All rooms cleared">
          <p className="text-parchment">Every room is cleared. Open the boss door from the map.</p>
          <Link href="/campaign" className="mt-4 inline-block text-candle underline">Back to the map</Link>
        </GrimoirePanel>
      </Shell>
    );
  }

  const guardian = GUARDIANS[campaign.type];

  if (progress.stage === "cleared") {
    return (
      <Shell title={def.name}>
        <GrimoirePanel title="Room cleared">
          <p className="text-ghost" role="status">The guardian dissolves into dust. You earned a relic and mastery of {progress.mastery}%.</p>
          <Link href="/campaign" className="mt-4 inline-block text-candle underline">Back to the map</Link>
        </GrimoirePanel>
      </Shell>
    );
  }

  let body: React.ReactNode = null;

  if (def.kind === "quiz") {
    if (progress.stage === "scout") {
      body = (
        <ScoutRun
          key="scout"
          topicName={def.name}
          pool={def.questions}
          onDone={(result, xp) => update((c) => completeScout(c, def.id, result, xp, today))}
        />
      );
    } else if (progress.stage === "lore") {
      body = <LoreReader key="lore" scrolls={def.lore} gaps={progress.gaps} onDone={() => update((c) => finishLore(c, def.id))} />;
    } else if (progress.stage === "battle") {
      body = (
        <QuizBattle
          key={`battle-${battleTry}`}
          title={`Battle: ${def.name}`}
          questions={battleQuestions(def.questions, progress.gaps)}
          maxHp={3}
          taunt={guardian.taunt}
          onFinish={(state) => {
            update((c) => finishBattle(c, def.id, state, today));
            if (state.status === "lost") setBattleTry((n) => n + 1);
          }}
          finishLabel="Face the mastery check"
        />
      );
    } else {
      body = (
        <QuizBattle
          key="check"
          title={`Mastery check: ${def.name}`}
          questions={checkQuestions(def.questions)}
          maxHp={2}
          onFinish={(state) => update((c) => finishCheck(c, def.id, state, today))}
          finishLabel="Claim the room"
        />
      );
    }
  } else if (def.kind === "code") {
    const problems = problemsForTopic(def.id);
    body = defended || problems.length === 0 ? null : (
      <CodeDuel key="duel" problems={problems} onSolved={() => setDefended(true)} />
    );
    if (defended) {
      body = (
        <QuizBattle
          key={`defend-${defendTry}`}
          title="Defend your solution"
          questions={def.questions}
          maxHp={2}
          taunt={guardian.taunt}
          onFinish={(state) => {
            if (state.status === "won") update((c) => finishProject(c, def.id, 1, true, today));
            else setDefendTry((n) => n + 1);
          }}
          finishLabel="Claim the room"
        />
      );
    }
  } else {
    body = (
      <DesignStudio
        key="design"
        onFinish={(score) => update((c) => finishProject(c, def.id, score, true, today))}
      />
    );
  }

  return (
    <Shell title={def.name}>
      <p className="mb-4 text-parchment-dim">{def.blurb}</p>
      {def.kind !== "quiz" ? (
        <div className="mb-4">
          <RuneButton variant="ghost" onClick={() => setShowLore((v) => !v)} aria-expanded={showLore}>
            {showLore ? "Hide the Archivist's scrolls" : "Read the Archivist's scrolls"}
          </RuneButton>
          {showLore ? (
            <ul className="mt-3 grid gap-3">
              {def.lore.map((s) => (
                <li key={s.title} className="rounded-md border border-crypt-border p-3">
                  <h2 className="text-lg font-semibold text-candle">{s.title}</h2>
                  <p className="text-parchment">{s.body}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {body}
    </Shell>
  );
}
