"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Art } from "@/components/art/Art";
import { SceneBackground } from "@/components/art/SceneBackground";
import { CodeDuel } from "@/components/game/CodeDuel";
import { DesignStudio } from "@/components/game/DesignStudio";
import { useGame } from "@/components/game/GameProvider";
import { CampaignGuard } from "@/components/game/Guard";
import { useVisitKey } from "@/components/game/useVisitKey";
import { LoreReader } from "@/components/game/LoreReader";
import { QuizBattle } from "@/components/game/QuizBattle";
import { ScoutRun } from "@/components/game/ScoutRun";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import { getTopic } from "@/lib/content";
import { problemsForTopic } from "@/lib/content/problems";
import {
  battleQuestions, checkQuestions, completeScout, finishBattle, finishCheck, finishLore, finishProject, orderedTopics,
} from "@/lib/game/campaign";
import { guardianArt } from "@/lib/art";
import { GUARDIANS } from "@/lib/game/report";
import type { Campaign, TopicDef, TopicProgress } from "@/lib/game/types";

const SCENES: Record<TopicDef["kind"], string> = { quiz: "bg-battle", code: "bg-code-duel", design: "bg-design-studio" };

export function RoomClient() {
  // Fresh on every visit: Next.js keeps hidden routes mounted with their old state.
  const visit = useVisitKey();
  return <CampaignGuard>{(campaign, today) => <Room key={visit} campaign={campaign} today={today} />}</CampaignGuard>;
}

function Shell({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Link href="/campaign" className="text-sm text-parchment-dim underline hover:text-candle">Back to the map</Link>
      <h1 className="mt-3 mb-6 text-3xl font-bold text-candle">{title}</h1>
      {children}
    </main>
  );
}

type RoomProps = { def: TopicDef; progress: TopicProgress; today: string; taunt: string; portrait: string; missed: readonly string[] };

function QuizRoom({ def, progress, today, taunt, portrait, missed }: Readonly<RoomProps>) {
  const { update } = useGame();
  const [battleTry, setBattleTry] = useState(0);

  if (progress.stage === "scout") {
    return <ScoutRun topicName={def.name} pool={def.questions} onDone={(result, xp) => update((c) => completeScout(c, def.id, result, xp, today))} />;
  }
  if (progress.stage === "lore") {
    return <LoreReader scrolls={def.lore} gaps={progress.gaps} onDone={() => update((c) => finishLore(c, def.id))} />;
  }
  if (progress.stage === "battle") {
    return (
      <QuizBattle
        key={`battle-${battleTry}`}
        title={`Battle: ${def.name}`}
        questions={battleQuestions(def.questions, progress.gaps, progress.seen, missed)}
        maxHp={3}
        taunt={taunt}
        portrait={portrait}
        finishLabel="Face the mastery check"
        onFinish={(state) => {
          update((c) => finishBattle(c, def.id, state, today));
          if (state.status === "lost") setBattleTry((n) => n + 1);
        }}
      />
    );
  }
  return (
    <QuizBattle
      key="check"
      title={`Mastery check: ${def.name}`}
      questions={checkQuestions(def.questions, progress.seen, missed)}
      maxHp={2}
      portrait={portrait}
      finishLabel="Claim the room"
      onFinish={(state) => update((c) => finishCheck(c, def.id, state, today))}
    />
  );
}

function CodeRoom({ def, today, taunt, portrait }: Readonly<Omit<RoomProps, "progress" | "missed">>) {
  const { update } = useGame();
  const [defended, setDefended] = useState(false);
  const [defendTry, setDefendTry] = useState(0);
  const problems = problemsForTopic(def.id);

  if (!defended) return <CodeDuel problems={problems} onSolved={() => setDefended(true)} />;
  return (
    <QuizBattle
      key={`defend-${defendTry}`}
      title="Defend your solution"
      questions={def.questions}
      maxHp={2}
      taunt={taunt}
      portrait={portrait}
      finishLabel="Claim the room"
      onFinish={(state) => {
        if (state.status === "won") update((c) => finishProject(c, def.id, 1, true, today));
        else setDefendTry((n) => n + 1);
      }}
    />
  );
}

function Scrolls({ def }: Readonly<{ def: TopicDef }>) {
  const [show, setShow] = useState(false);
  return (
    <div className="mb-4">
      <RuneButton variant="ghost" onClick={() => setShow((v) => !v)} aria-expanded={show}>
        {show ? "Hide the Archivist's scrolls" : "Read the Archivist's scrolls"}
      </RuneButton>
      {show ? (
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
  );
}

function Room({ campaign, today }: Readonly<{ campaign: Campaign; today: string }>) {
  const { update } = useGame();
  // Keep showing the room we entered even after it clears and the next one opens.
  const [roomId] = useState(() => orderedTopics(campaign).find((t) => t.stage !== "cleared")?.id ?? null);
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
  if (progress.stage === "cleared") {
    return (
      <Shell title={def.name}>
        <SceneBackground id="bg-battle" />
        <GrimoirePanel title="Room cleared">
          <Art id="relic" className="mx-auto mb-4 w-32" eager />
          <output className="block text-ghost">The guardian dissolves into dust. You earned a relic and mastery of {progress.mastery}%.</output>
          <Link href="/campaign" className="mt-4 inline-block text-candle underline">Back to the map</Link>
        </GrimoirePanel>
      </Shell>
    );
  }

  const taunt = GUARDIANS[campaign.type].taunt;
  const portrait = guardianArt(campaign.type);
  let body: ReactNode;
  if (def.kind === "quiz") body = <QuizRoom def={def} progress={progress} today={today} taunt={taunt} portrait={portrait} missed={campaign.missed} />;
  else if (def.kind === "code") body = <CodeRoom def={def} today={today} taunt={taunt} portrait={portrait} />;
  else body = <DesignStudio onFinish={(score) => update((c) => finishProject(c, def.id, score, true, today))} />;

  return (
    <Shell title={def.name}>
      <SceneBackground id={SCENES[def.kind]} />
      <p className="mb-4 text-parchment-dim">{def.blurb}</p>
      {def.kind === "quiz" ? null : <Scrolls def={def} />}
      {body}
    </Shell>
  );
}
