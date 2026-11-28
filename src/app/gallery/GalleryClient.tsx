"use client";

import { useState } from "react";
import {
  CandleHp,
  GrimoirePanel,
  Hourglass,
  MoonMeter,
  RuneButton,
  ScrollModal,
} from "@/components/ui";
import { Art } from "@/components/art/Art";
import { useSound } from "@/components/sound/SoundProvider";
import { allArt, type ArtKind } from "@/lib/art";
import soundManifest from "@/lib/sound/manifest.json";
import type { SoundEffect } from "@/lib/sound";

const ART_GROUPS: { kind: ArtKind; title: string }[] = [
  { kind: "portrait", title: "Portraits" },
  { kind: "scene", title: "Scenes" },
  { kind: "icon", title: "Icons" },
];

const ART_CREDIT = "AI-generated with xAI Grok Imagine";

export function GalleryClient() {
  const [hp, setHp] = useState(5);
  const [readiness, setReadiness] = useState(35);
  const [open, setOpen] = useState(false);

  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
      <h1 className="text-4xl font-bold text-candle">Component gallery</h1>
      <p className="mt-2 text-parchment-dim">
        The Haunted Library kit. Every spooky element has a job.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <GrimoirePanel title="Candle HP">
          <CandleHp current={hp} max={5} label="Your hit points" />
          <div className="mt-4 flex gap-3">
            <RuneButton variant="danger" onClick={() => setHp((v) => Math.max(0, v - 1))}>
              Wrong answer
            </RuneButton>
            <RuneButton variant="ghost" onClick={() => setHp(5)}>
              Relight
            </RuneButton>
          </div>
        </GrimoirePanel>

        <GrimoirePanel title="Moon meter">
          <MoonMeter value={readiness} label="Readiness" />
          <div className="mt-4 flex gap-3">
            <RuneButton onClick={() => setReadiness((v) => Math.min(100, v + 15))}>
              Clear a room
            </RuneButton>
            <RuneButton variant="ghost" onClick={() => setReadiness(0)}>
              Reset
            </RuneButton>
          </div>
        </GrimoirePanel>

        <GrimoirePanel title="Hourglass">
          <Hourglass daysLeft={6} totalDays={14} />
        </GrimoirePanel>

        <GrimoirePanel
          title="Lore scroll"
          footer="Scrolls are read with the Archivist. Press Escape to close."
        >
          <p className="mb-4">Open a scroll to see the modal with its focus trap.</p>
          <RuneButton onClick={() => setOpen(true)}>Unroll scroll</RuneButton>
        </GrimoirePanel>
      </div>

      <section aria-labelledby="art-heading" className="mt-14">
        <h2 id="art-heading" className="text-2xl font-bold text-candle">Illustrations</h2>
        <p className="mt-1 text-parchment-dim">
          AI-generated with xAI Grok Imagine and curated for QuestHire. Credits in CREDITS.md.
        </p>
        {ART_GROUPS.map((group) => (
          <section key={group.kind} aria-labelledby={`art-${group.kind}`} className="mt-6">
            <h3 id={`art-${group.kind}`} className="text-xl font-bold text-parchment">{group.title}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {allArt()
                .filter((a) => a.kind === group.kind)
                .map((a) => (
                  <li key={a.id} className="rounded-md border border-crypt-border bg-crypt p-2">
                    <Art id={a.id} alt={a.alt || `${a.id} (decorative)`} sizes="(min-width: 1024px) 240px, 45vw" />
                    <p className="mt-2 font-mono text-xs text-parchment-dim">{a.id}</p>
                    <p className="text-xs text-parchment-dim">{ART_CREDIT}</p>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </section>

      <SoundBoard />

      <ScrollModal
        open={open}
        onClose={() => setOpen(false)}
        title="Caching, in one scroll"
        footer="Adapted lore appears here with attribution."
      >
        <p>
          A cache trades freshness for speed. Decide what may go stale, for how
          long, and who pays when it does.
        </p>
      </ScrollModal>
    </main>
  );
}

function SoundBoard() {
  const { play } = useSound();
  const effects = soundManifest.sounds.filter((s) => s.id !== "ambient");
  return (
    <section aria-labelledby="sound-heading" className="mt-14">
      <h2 id="sound-heading" className="text-2xl font-bold text-candle">Sound</h2>
      <p className="mt-1 text-parchment-dim">
        Sound is always on. The ambient loop starts with your first click or key press. All files are CC0.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {effects.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 rounded-md border border-crypt-border bg-crypt p-3">
            <span className="text-parchment">
              {s.use}
              <span className="block text-xs text-parchment-dim">{s.source} by {s.author}, {s.license}</span>
            </span>
            <RuneButton variant="ghost" onClick={() => play(s.id as SoundEffect)}>
              Play<span className="sr-only"> {s.use}</span>
            </RuneButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
