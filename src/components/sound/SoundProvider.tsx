"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { AMBIENT_VOLUME, EFFECT_VOLUME, soundFile, UNLOCK_EVENTS, type SoundEffect } from "@/lib/sound";

type SoundContextValue = {
  play: (id: SoundEffect) => void;
};

const SoundContext = createContext<SoundContextValue>({ play: () => {} });

/** Resolves true when the audio started. Autoplay rules reject play() until the user interacts. */
async function tryPlay(audio: HTMLAudioElement): Promise<boolean> {
  try {
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

/**
 * Sound is always on (product decision). The ambient loop starts as soon as the browser allows it,
 * which is the first click, tap or key press, and keeps playing in background tabs.
 * The provider sits in the root layout, so the loop survives client-side navigation.
 */
export function SoundProvider({ children }: Readonly<{ children: ReactNode }>) {
  const ambient = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const loop = new Audio(soundFile("ambient"));
    loop.loop = true;
    loop.volume = AMBIENT_VOLUME;
    ambient.current = loop;

    // One attempt at a time, and none after the loop has started, so quick gestures never double-play.
    // A gesture that lands during a pending attempt asks for one retry; browsers remember the
    // interaction, so the retry is allowed even though it runs after the event.
    let started = false;
    let pending = false;
    let retry = false;
    const removeListeners = () => {
      for (const event of UNLOCK_EVENTS) window.removeEventListener(event, unlock);
    };
    async function unlock() {
      if (started) return;
      if (pending) {
        retry = true;
        return;
      }
      pending = true;
      started = await tryPlay(loop);
      pending = false;
      if (started) removeListeners();
      else if (retry) {
        retry = false;
        await unlock();
      }
    }
    for (const event of UNLOCK_EVENTS) window.addEventListener(event, unlock);
    void unlock();

    return () => {
      removeListeners();
      loop.pause();
    };
  }, []);

  const play = useCallback((id: SoundEffect) => {
    const audio = new Audio(soundFile(id));
    audio.volume = EFFECT_VOLUME;
    void tryPlay(audio);
  }, []);

  const value = useMemo(() => ({ play }), [play]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
