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
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-1.5 inline h-4 w-4 align-[-3px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        {enabled ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m22 9-6 6M16 9l6 6" />}
      </svg>
      Sound {enabled ? "on" : "off"}
    </button>
  );
}
