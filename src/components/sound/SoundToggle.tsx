"use client";

import { useSound } from "./SoundProvider";

/** Header switch. Uses aria-pressed so screen readers announce the state. */
export function SoundToggle() {
  const { enabled, setEnabled } = useSound();
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={() => setEnabled(!enabled)}
      className="rounded-md border border-crypt-border px-3 py-1 text-sm text-parchment hover:bg-crypt-raised"
    >
      <span aria-hidden="true">{enabled ? "🔊 " : "🔇 "}</span>
      Sound {enabled ? "on" : "off"}
    </button>
  );
}
