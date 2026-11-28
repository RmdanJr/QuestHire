import manifest from "./manifest.json";

export type SoundId = "correct" | "wrong" | "page" | "door" | "relic" | "defeat" | "ambient";
export type SoundEffect = Exclude<SoundId, "ambient">;

export const SOUND_PREF_KEY = "questhire.sound.v1";

export function soundFile(id: SoundId): string {
  const entry = manifest.sounds.find((s) => s.id === id);
  if (!entry) throw new Error(`Unknown sound: ${id}`);
  return entry.file;
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Sound is off unless the player turned it on. */
export function loadSoundPref(store: Store): boolean {
  try {
    return store.getItem(SOUND_PREF_KEY) === "on";
  } catch {
    return false;
  }
}

export function saveSoundPref(store: Store, on: boolean): void {
  try {
    store.setItem(SOUND_PREF_KEY, on ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}

export const EFFECT_VOLUME = 0.6;
export const AMBIENT_VOLUME = 0.25;
