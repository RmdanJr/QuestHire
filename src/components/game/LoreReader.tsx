"use client";

import { useState } from "react";
import { GrimoirePanel, RuneButton } from "@/components/ui";
import type { Level, LoreScroll } from "@/lib/game/types";
import { Art } from "@/components/art/Art";
import { useSound } from "@/components/sound/SoundProvider";

type Props = {
  scrolls: readonly LoreScroll[];
  gaps: readonly Level[];
  onDone: () => void;
};

/** Scrolls for the levels the player missed, one at a time. With no gaps, all scrolls are offered. */
export function LoreReader({ scrolls, gaps, onDone }: Readonly<Props>) {
  const relevant = gaps.length > 0 ? scrolls.filter((s) => gaps.includes(s.level)) : scrolls;
  const list = relevant.length > 0 ? relevant : scrolls;
  const { play } = useSound();
  const [index, setIndexState] = useState(0);
  const setIndex = (n: number) => {
    play("page");
    setIndexState(n);
  };
  const scroll = list[index];
  if (!scroll) return null;
  const isLast = index === list.length - 1;

  return (
    <GrimoirePanel title={`Lore scroll ${index + 1} of ${list.length}`}>
      <Art id="archivist" className="float-right mb-3 ml-4 w-24 sm:w-32" eager />
      <p className="text-sm text-parchment-dim">The Archivist unrolls a scroll.</p>
      <h3 className="mt-2 text-xl font-semibold text-candle">{scroll.title}</h3>
      <p className="mt-3 text-lg text-parchment">{scroll.body}</p>
      <div className="mt-6 flex gap-3">
        {index > 0 ? <RuneButton variant="ghost" onClick={() => setIndex(index - 1)}>Previous</RuneButton> : null}
        {isLast ? (
          <RuneButton onClick={onDone}>Go to battle</RuneButton>
        ) : (
          <RuneButton onClick={() => setIndex(index + 1)}>Next scroll</RuneButton>
        )}
      </div>
    </GrimoirePanel>
  );
}
