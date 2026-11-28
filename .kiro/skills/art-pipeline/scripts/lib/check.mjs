/**
 * Asset checks used by `npm run art:check` (and `npm run check`).
 * Pure function over facts read from disk, so it is easy to test.
 */
import { OUTPUT, TOTAL_ART_BUDGET_BYTES } from "./prompts.mjs";

const KINDS = Object.keys(OUTPUT);
const ALLOWED_SOUND_LICENSES = ["CC0-1.0"];

/** Requirement 3.6: minimum committed images (the shipped set has 26). */
export const MIN_ART_IMAGES = 26;
/** Requirements 3.2 to 3.5: one costume per role, the Archivist, the boss door, a map and a battle backdrop. */
export const REQUIRED_ART_IDS = [
  "costume-backend", "costume-frontend", "costume-data", "costume-manager", "costume-generic",
  "archivist", "boss-door", "bg-map", "bg-battle",
];

/**
 * @param {{
 *   manifest: { assets: { id: string, kind: string, aspect: string, alt: string, subject: string }[] },
 *   ready: { assets: { id: string, file: string, model: string, chosen: string }[] },
 *   sounds: { sounds: { id: string, file: string, license: string, url: string, author: string }[] },
 *   fileSize: (publicPath: string) => number | null,
 *   credits: string,
 * }} facts
 * @returns {string[]} problems
 */
export function findAssetProblems({ manifest, ready, sounds, fileSize, credits }) {
  const problems = [];
  const ids = manifest.assets.map((a) => a.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length > 0) problems.push(`Duplicate art ids: ${[...new Set(dupes)].join(", ")}`);

  for (const a of manifest.assets) {
    if (!KINDS.includes(a.kind)) problems.push(`${a.id}: unknown kind "${a.kind}"`);
    if (!a.subject || a.subject.length < 20) problems.push(`${a.id}: subject prompt is missing or too short`);
    if (a.kind !== "scene" && !a.alt && !a.id.startsWith("room-")) problems.push(`${a.id}: needs alt text`);
  }

  for (const id of REQUIRED_ART_IDS) {
    if (!ids.includes(id)) problems.push(`Set coverage: manifest lacks "${id}"`);
  }
  if (manifest.assets.length < MIN_ART_IMAGES) {
    problems.push(`Set coverage: ${manifest.assets.length} images, at least ${MIN_ART_IMAGES} required`);
  }

  let total = 0;
  for (const r of ready.assets) {
    const asset = manifest.assets.find((a) => a.id === r.id);
    if (!asset) {
      problems.push(`ready.json lists "${r.id}", which is not in the manifest`);
      continue;
    }
    const size = fileSize(r.file);
    if (size === null) {
      problems.push(`${r.id}: ${r.file} is missing`);
      continue;
    }
    total += size;
    const max = OUTPUT[asset.kind]?.maxBytes ?? 0;
    if (size > max) problems.push(`${r.id}: ${Math.round(size / 1000)} KB is over the ${Math.round(max / 1000)} KB budget`);
    if (!r.model) problems.push(`${r.id}: missing the model used, needed for the AI-art credit`);
  }
  if (total > TOTAL_ART_BUDGET_BYTES) problems.push(`All art is ${Math.round(total / 1e6)} MB, over the 8 MB budget`);
  if (ready.assets.length > 0 && !/AI-generated/i.test(credits)) problems.push("CREDITS.md must say the art is AI-generated");

  for (const s of sounds.sounds) {
    if (fileSize(s.file) === null) problems.push(`Sound ${s.id}: ${s.file} is missing`);
    if (!ALLOWED_SOUND_LICENSES.includes(s.license)) problems.push(`Sound ${s.id}: license ${s.license} is not allowed (CC0 only)`);
    if (!credits.includes(s.url)) problems.push(`Sound ${s.id}: CREDITS.md does not link ${s.url}`);
  }
  return problems;
}
