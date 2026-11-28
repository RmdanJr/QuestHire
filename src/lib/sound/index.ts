import manifest from "./manifest.json";

export type SoundId = "correct" | "wrong" | "page" | "door" | "relic" | "defeat" | "ambient";
export type SoundEffect = Exclude<SoundId, "ambient">;

export function soundFile(id: SoundId): string {
  const entry = manifest.sounds.find((s) => s.id === id);
  if (!entry) throw new Error(`Unknown sound: ${id}`);
  return entry.file;
}

export const EFFECT_VOLUME = 0.6;
export const AMBIENT_VOLUME = 0.25;

/** Browsers only allow audio to start after one of these user gestures. */
export const UNLOCK_EVENTS = ["pointerdown", "keydown", "touchstart"] as const;
