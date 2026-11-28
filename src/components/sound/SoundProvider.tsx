"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AMBIENT_VOLUME, EFFECT_VOLUME, loadSoundPref, saveSoundPref, soundFile, type SoundEffect,
} from "@/lib/sound";

type SoundContextValue = {
  enabled: boolean;
  setEnabled: (on: boolean) => void;
  play: (id: SoundEffect) => void;
};

const SoundContext = createContext<SoundContextValue>({ enabled: false, setEnabled: () => {}, play: () => {} });

function safePlay(audio: HTMLAudioElement) {
  try {
    const result = audio.play();
    // Autoplay rules can reject play(); a missed sound is never an error worth showing.
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch {
    // Some environments (tests, old browsers) do not implement media playback.
  }
}

/** Sound is off by default, remembered per browser, and never loads files until turned on. */
export function SoundProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [enabled, setEnabledState] = useState(false);
  const ambient = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Reading browser storage has to happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabledState(loadSoundPref(window.localStorage));
  }, []);

  useEffect(() => {
    if (!enabled) {
      ambient.current?.pause();
      return;
    }
    if (!ambient.current) {
      const audio = new Audio(soundFile("ambient"));
      audio.loop = true;
      audio.volume = AMBIENT_VOLUME;
      ambient.current = audio;
    }
    const loop = ambient.current;
    safePlay(loop);
    const onVisibility = () => (document.hidden ? loop.pause() : safePlay(loop));
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [enabled]);

  const setEnabled = useCallback((on: boolean) => {
    setEnabledState(on);
    saveSoundPref(window.localStorage, on);
  }, []);

  const play = useCallback(
    (id: SoundEffect) => {
      if (!enabled) return;
      const audio = new Audio(soundFile(id));
      audio.volume = EFFECT_VOLUME;
      safePlay(audio);
    },
    [enabled],
  );

  const value = useMemo(() => ({ enabled, setEnabled, play }), [enabled, setEnabled, play]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
