"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Art } from "@/components/art/Art";
import { SceneBackground } from "@/components/art/SceneBackground";
import { CampaignGuard } from "@/components/game/Guard";
import { useGame } from "@/components/game/GameProvider";
import { GrimoirePanel, Hourglass, MoonMeter, RuneButton, ScrollModal } from "@/components/ui";
import { costumeFor } from "@/lib/art";
import { getTopic } from "@/lib/content";
import { bossUnlocked, daysLeft, orderedTopics, roomStatus, type RoomStatus } from "@/lib/game/campaign";
import { daysBetween } from "@/lib/game/dates";
import { readiness } from "@/lib/game/readiness";
import { INTERVIEW_TYPE_LABELS, type Campaign } from "@/lib/game/types";
import { levelFromXp, xpForLevel } from "@/lib/game/xp";

export function CampaignClient() {
  return <CampaignGuard>{(campaign, today) => <DungeonMap campaign={campaign} today={today} />}</CampaignGuard>;
}

function statusText(status: RoomStatus): string {
  if (status === "cleared") return "Cleared";
  if (status === "open") return "Open";
  return "Locked: clear the earlier room first";
}

function statusColor(status: RoomStatus): string {
  if (status === "cleared") return "text-ghost";
  if (status === "open") return "text-candle";
  return "text-parchment-dim";
}

/** The boss door with the company name on its plaque. The name is real text over the image. */
function BossDoor({ company, sealed }: Readonly<{ company: string; sealed: boolean }>) {
  return (
    <div className={`relative mx-auto w-40 sm:w-48 ${sealed ? "opacity-70 grayscale-[40%]" : ""}`}>
      <Art id="boss-door" alt="" />
      <span className="absolute inset-x-[30%] top-[27%] truncate text-center rounded-sm bg-void/60 px-1 py-0.5 font-display text-xs font-semibold uppercase tracking-wider text-candle sm:text-sm">
        {company}
      </span>
    </div>
  );
}

function planDay(campaign: Campaign, topicId: string): number {
  return campaign.plan.find((d) => d.topicIds.includes(topicId))?.day ?? 1;
}

function DungeonMap({ campaign, today }: Readonly<{ campaign: Campaign; today: string }>) {
  const { reset } = useGame();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const left = daysLeft(campaign, today);
  const total = Math.max(1, left, daysBetween(campaign.createdOn, campaign.interviewDate));
  const moon = readiness(campaign.topics, today);
  const level = levelFromXp(campaign.xp);
  const nextXp = xpForLevel(level + 1);
  const rooms = orderedTopics(campaign);
  const unlocked = bossUnlocked(campaign);
  const missedCount = campaign.missed.length;
  const missedWord = missedCount === 1 ? "question waits" : "questions wait";
  const missedText =
    missedCount === 0
      ? "No missed questions yet. Anything you get wrong will wait here for a second try."
      : `${missedCount} missed ${missedWord} for a second try.`;

  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-sm uppercase tracking-[0.25em] text-ghost">{INTERVIEW_TYPE_LABELS[campaign.type]}</p>
          <h1 className="text-3xl font-bold text-candle">{campaign.role} at {campaign.company}</h1>
        </div>
        <RuneButton variant="ghost" onClick={() => setConfirming(true)}>Abandon quest</RuneButton>
      </div>

      <SceneBackground id="bg-map" />
      <section aria-label="Your costume" className="mt-6 flex items-center gap-4 rounded-lg border border-crypt-border bg-crypt/80 p-4">
        <Art id={costumeFor(campaign.role)} className="w-20 shrink-0" eager />
        <p className="text-parchment">
          <span className="block font-display text-sm uppercase tracking-widest text-parchment-dim">Your costume</span>
          {campaign.role}{campaign.skills.length > 0 ? `, stitched with ${campaign.skills.slice(0, 4).join(", ")}` : ""}
        </p>
      </section>

      <section aria-label="Your status" className="mt-6 grid gap-4 sm:grid-cols-4">
        <GrimoirePanel title="Time" headingLevel={2}>
          <Hourglass daysLeft={left} totalDays={total} />
        </GrimoirePanel>
        <GrimoirePanel title="Readiness" headingLevel={2}>
          <MoonMeter value={moon} label="Interview readiness" size={72} />
        </GrimoirePanel>
        <GrimoirePanel title="Level" headingLevel={2}>
          <p className="text-3xl font-bold text-candle">{level}</p>
          <p className="text-sm text-parchment-dim">{campaign.xp} / {nextXp} XP</p>
        </GrimoirePanel>
        <GrimoirePanel title="Streak" headingLevel={2}>
          <p className="text-3xl font-bold text-ghost">{campaign.streak.count}</p>
          <p className="text-sm text-parchment-dim">{campaign.streak.count === 1 ? "day" : "days"} in a row</p>
        </GrimoirePanel>
      </section>

      <section aria-labelledby="path-heading" className="mt-10">
        <h2 id="path-heading" className="text-2xl font-bold text-parchment">The ectoplasm path</h2>
        <ol className="mt-4 grid gap-4">
          {rooms.map((room) => {
            const def = getTopic(room.id);
            const status = roomStatus(campaign, room.id);
            return (
              <li key={room.id} className={`relative rounded-lg border-2 bg-crypt p-5 ${status === "locked" ? "border-crypt-border/50 opacity-80" : "border-crypt-border"}`}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <Art id={`room-${status}`} alt="" className="w-16 shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm text-parchment-dim">Day {planDay(campaign, room.id)}</p>
                    <h3 className="text-xl font-semibold text-parchment">{def?.name ?? room.id}</h3>
                    <p className="text-sm text-parchment-dim">{def?.blurb}</p>
                    <p className="mt-2 text-sm">
                      <span className={statusColor(status)}>{statusText(status)}</span>
                      <span className="text-parchment-dim"> · mastery {room.mastery}%</span>
                    </p>
                  </div>
                  {status === "open" ? (
                    <RuneButton onClick={() => router.push("/campaign/room")}>
                      {room.stage === "scout" && room.mastery === 0 ? "Enter the room" : "Continue"}
                    </RuneButton>
                  ) : null}
                </div>
                <div aria-hidden="true" className="absolute -bottom-4 left-8 h-4 w-0.5 bg-ghost/40" />
              </li>
            );
          })}
        </ol>

        <div className={`mt-6 rounded-lg border-2 p-6 text-center ${unlocked ? "border-candle bg-crypt-raised" : "border-crypt-border/50 bg-crypt"}`}>
          <BossDoor company={campaign.company} sealed={!unlocked} />
          <h3 className="mt-4 text-2xl font-bold text-candle">The door of {campaign.company}</h3>
          <p className="mt-1 text-parchment-dim">
            {unlocked ? "Every room is cleared. The final boss waits." : "Sealed until every room is cleared."}
          </p>
          {campaign.boss ? (
            <p className="mt-2 text-sm text-parchment">Last result: {campaign.boss.won ? "victory" : "defeat"}, {campaign.boss.correct} of {campaign.boss.total} correct.</p>
          ) : null}
          {unlocked ? <RuneButton className="mt-4" onClick={() => router.push("/campaign/boss")}>Open the door</RuneButton> : null}
        </div>
      </section>

      <section aria-labelledby="review-heading" className="mt-10">
        <h2 id="review-heading" className="text-2xl font-bold text-parchment">Review chamber</h2>
        <p className="mt-1 text-parchment-dim">
          {missedText}
        </p>
        {campaign.missed.length > 0 ? <Link href="/campaign/review" className="mt-3 inline-block text-candle underline">Enter the review chamber</Link> : null}
      </section>

      <ScrollModal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Abandon this quest?"
        footer={
          <RuneButton variant="danger" onClick={() => { reset(); router.push("/summon"); }}>Abandon and start over</RuneButton>
        }
      >
        <p>Your progress for {campaign.company} will be erased from this browser. This cannot be undone.</p>
      </ScrollModal>
    </main>
  );
}
