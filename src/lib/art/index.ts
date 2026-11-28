import type { InterviewType } from "@/lib/game/types";
import manifest from "./manifest.json";
import ready from "./ready.json";

export type ArtKind = "portrait" | "scene" | "icon";

export type ArtInfo = {
  id: string;
  kind: ArtKind;
  alt: string;
  /** Present only once the image has been promoted into public/art. */
  src: string | null;
  width: number;
  height: number;
};

const ASPECT_FALLBACK: Record<string, [number, number]> = {
  "3:4": [768, 1024],
  "2:3": [768, 1152],
  "16:9": [1280, 720],
  "1:1": [256, 256],
};

/** Look up an asset. Unknown ids return null so a typo never breaks a page. */
export function artInfo(id: string): ArtInfo | null {
  const asset = manifest.assets.find((a) => a.id === id);
  if (!asset) return null;
  const file = (ready.assets as { id: string; file: string; width: number; height: number }[]).find((r) => r.id === id);
  const [w, h] = ASPECT_FALLBACK[asset.aspect] ?? [512, 512];
  return {
    id,
    kind: asset.kind as ArtKind,
    alt: asset.alt,
    src: file?.file ?? null,
    width: file?.width ?? w,
    height: file?.height ?? h,
  };
}

export function allArt(): ArtInfo[] {
  return manifest.assets.map((a) => artInfo(a.id)).filter((a): a is ArtInfo => a !== null);
}

export function guardianArt(type: InterviewType): string {
  return `guardian-${type}`;
}

const COSTUMES: { id: string; words: RegExp }[] = [
  { id: "costume-manager", words: /\b(lead|manager|head|director|principal|staff|architect|vp|cto)\b/i },
  { id: "costume-data", words: /\b(data|ml|machine learning|ai|analyst|scientist|analytics)\b/i },
  { id: "costume-frontend", words: /\b(front[- ]?end|ui|ux|design(er)?|web|mobile|ios|android)\b/i },
  { id: "costume-backend", words: /\b(back[- ]?end|platform|infra(structure)?|devops|sre|cloud|systems?|api)\b/i },
  { id: "costume-backend", words: /\b(full[- ]?stack|software|engineer|developer|programmer)\b/i },
];

/** The wardrobe costume for a role title. More specific roles win over the generic engineer match. */
export function costumeFor(role: string): string {
  return COSTUMES.find((c) => c.words.test(role))?.id ?? "costume-generic";
}
