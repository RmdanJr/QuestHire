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

/** Autoplay rules can reject play(), and some environments throw. A missed sound is never worth an error. */
async function safePlay(audio: HTMLAudioElement): Promise<void> {
  try {
    await audio.play();
  } catch {
    // Ignored on purpose: sound is decoration.
  }
}

/** Sound is off by default, remembered per browser, and never loads files until turned on. */
export function SoundProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [enabled, setEnabled] = useState(false);
  const ambient = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Reading browser storage has to happen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabled(loadSoundPref(window.localStorage));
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
    void safePlay(loop);
    const onVisibility = () => {
      if (document.hidden) loop.pause();
      else void safePlay(loop);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [enabled]);

  const choose = useCallback((on: boolean) => {
    setEnabled(on);
    saveSoundPref(window.localStorage, on);
  }, []);

  const play = useCallback(
    (id: SoundEffect) => {
      if (!enabled) return;
      const audio = new Audio(soundFile(id));
      audio.volume = EFFECT_VOLUME;
      void safePlay(audio);
    },
    [enabled],
  );

  const value = useMemo(() => ({ enabled, setEnabled: choose, play }), [enabled, choose, play]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
