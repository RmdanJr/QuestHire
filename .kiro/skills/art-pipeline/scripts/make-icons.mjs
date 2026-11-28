#!/usr/bin/env node
/**
 * Build the app icons from one Grok Imagine candidate:
 *   src/app/favicon.ico     16, 32 and 48 px, transparent corners
 *   src/app/icon.png        192 px, transparent corners
 *   src/app/apple-icon.png  180 px, solid background (iOS rounds the corners itself)
 *
 *   npm run art:icons -- 2        (candidate number in .local/art-candidates/app-icon/)
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { encodeIco } from "./lib/ico.mjs";

const ROOT = process.cwd();
const VOID = "#0d0a14";

/** Crop to the medallion: drop the near-black margin, keep it square. */
async function squareCrop(input) {
  const trimmed = await sharp(input).trim({ background: "#000000", threshold: 40 }).toBuffer({ resolveWithObject: true });
  const side = Math.max(trimmed.info.width, trimmed.info.height);
  return sharp(trimmed.data)
    .resize(side, side, { fit: "contain", background: VOID })
    .png()
    .toBuffer();
}

function circleMask(size) {
  const r = size / 2;
  return Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff"/></svg>`);
}

/** Palette PNG keeps painterly icons small (a full-colour 512 px PNG is over 500 KB). */
const PNG = { compressionLevel: 9, palette: true, quality: 85, effort: 10 };

async function round(square, size) {
  const base = await sharp(square).resize(size, size, { kernel: "lanczos3" }).ensureAlpha().toBuffer();
  const masked = await sharp(base).composite([{ input: circleMask(size), blend: "dest-in" }]).png().toBuffer();
  return sharp(masked).png(PNG).toBuffer();
}

async function main() {
  const n = process.argv[2];
  if (!/^\d+$/.test(n ?? "")) throw new Error("Usage: npm run art:icons -- <candidate number>");
  const square = await squareCrop(join(ROOT, ".local/art-candidates/app-icon", `${n}.jpg`));
  const ico = encodeIco(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await round(square, size) }))));
  writeFileSync(join(ROOT, "src/app/favicon.ico"), ico);
  writeFileSync(join(ROOT, "src/app/icon.png"), await round(square, 192));
  const apple = await sharp(square).resize(180, 180).flatten({ background: VOID }).png(PNG).toBuffer();
  writeFileSync(join(ROOT, "src/app/apple-icon.png"), apple);
  console.log(`favicon.ico ${ico.length} B, icon.png 192, apple-icon.png 180 from candidate ${n}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
