/**
 * Pure helpers for the art pipeline: prompt building, cost guard and output sizes.
 * The shared style text lives here so every image gets the same look (see .kiro/steering/art-style.md).
 */

export const STYLE =
  "Dark storybook illustration, painterly with visible brush texture and soft edges. " +
  "Palette: deep purple and near-black shadows, warm candlelight in amber and ember orange, teal ghost light, parchment highlights. " +
  "Spooky but friendly, eerie and whimsical, never gory. Lit by candles and lanterns, teal rim light on ghosts.";

export const NEGATIVE = "No text, no letters, no words, no logos, no watermark, no signature, no frame, no blood, no gore, no real people.";

const FRAMING = {
  portrait: "Single subject, centered, three-quarter view, plain dark vignette background that fades to near-black at the edges.",
  scene: "Wide establishing shot, keep the center and top darker and calm so text can sit on top.",
  icon: "Single object, centered, close-up, plain near-black background.",
};

/** Target width in pixels and size budget in bytes, per kind. */
export const OUTPUT = {
  portrait: { width: 768, maxBytes: 200_000 },
  scene: { width: 1600, maxBytes: 350_000 },
  icon: { width: 256, maxBytes: 60_000 },
};

export const TOTAL_ART_BUDGET_BYTES = 8_000_000;

/** @param {{ kind: keyof typeof FRAMING, subject: string }} asset */
export function buildPrompt(asset) {
  const framing = FRAMING[asset.kind];
  if (!framing) throw new Error(`Unknown asset kind: ${asset.kind}`);
  return `${capitalize(asset.subject)}. ${framing} ${STYLE} ${NEGATIVE}`;
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Pick assets by id. An empty list means all assets.
 * @template {{ id: string }} T
 * @param {T[]} assets
 * @param {string[]} ids
 * @returns {T[]}
 */
export function selectAssets(assets, ids) {
  if (ids.length === 0) return assets;
  const unknown = ids.filter((id) => !assets.some((a) => a.id === id));
  if (unknown.length > 0) throw new Error(`Unknown asset id: ${unknown.join(", ")}`);
  return assets.filter((a) => ids.includes(a.id));
}

/** Estimated cost in USD, rounded to cents. */
export function estimateCost(count, variants, pricePerImage) {
  return Math.round(count * variants * pricePerImage * 100) / 100;
}

/**
 * Parse `--ids a,b --variants 3 --budget 5 --dry-run`.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const out = { ids: [], variants: 3, budget: 5, dryRun: false, skipExisting: true };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") out.dryRun = true;
    else if (arg === "--force") out.skipExisting = false;
    else if (arg === "--ids") out.ids = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (arg === "--variants") out.variants = Number(argv[++i]);
    else if (arg === "--budget") out.budget = Number(argv[++i]);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(out.variants) || out.variants < 1 || out.variants > 10) throw new Error("--variants must be 1 to 10");
  if (!Number.isFinite(out.budget) || out.budget <= 0) throw new Error("--budget must be a positive number of USD");
  return out;
}

/** xAI reports cost in ticks of 1e-10 USD. */
export function ticksToUsd(ticks) {
  return typeof ticks === "number" ? ticks / 1e10 : null;
}
