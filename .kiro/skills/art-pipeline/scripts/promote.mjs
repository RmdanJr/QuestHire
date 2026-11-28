#!/usr/bin/env node
/**
 * Promote chosen candidates into the app: resize, convert to WebP, write public/art/<id>.webp
 * and record the pick in src/lib/art/ready.json.
 *
 *   npm run art:promote -- archivist=2 boss-door=1
 */
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { OUTPUT } from "./lib/prompts.mjs";

const ROOT = process.cwd();

async function encode(input, kind) {
  const { width, maxBytes } = OUTPUT[kind];
  // Step quality down until the file fits its budget.
  for (const quality of [72, 64, 56, 48, 40]) {
    const buffer = await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 }).toBuffer();
    if (buffer.length <= maxBytes) return { buffer, quality };
  }
  throw new Error(`Could not fit ${input} under ${maxBytes} bytes`);
}

async function main() {
  const picks = process.argv.slice(2).map((arg) => {
    const [id, n] = arg.split("=");
    if (!id || !/^\d+$/.test(n ?? "")) throw new Error(`Use id=number, got "${arg}"`);
    return { id, n };
  });
  if (picks.length === 0) throw new Error("Nothing to promote. Example: npm run art:promote -- archivist=2");
  const manifestPath = join(ROOT, "src/lib/art/manifest.json");
  const readyPath = join(ROOT, "src/lib/art/ready.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const ready = JSON.parse(readFileSync(readyPath, "utf8"));
  for (const { id, n } of picks) {
    const asset = manifest.assets.find((a) => a.id === id);
    if (!asset) throw new Error(`Unknown asset id: ${id}`);
    const input = join(ROOT, ".local/art-candidates", id, `${n}.jpg`);
    statSync(input);
    const { buffer, quality } = await encode(input, asset.kind);
    const meta = await sharp(buffer).metadata();
    const file = `/art/${id}.webp`;
    writeFileSync(join(ROOT, "public", file), buffer);
    const entry = { id, file, width: meta.width, height: meta.height, model: manifest.model, chosen: `${n}`, generatedOn: new Date().toISOString().slice(0, 10) };
    ready.assets = [...ready.assets.filter((r) => r.id !== id), entry].sort((a, b) => a.id.localeCompare(b.id));
    console.log(`${id}: candidate ${n} -> ${file} (${meta.width}x${meta.height}, q${quality}, ${Math.round(buffer.length / 1000)} KB)`);
  }
  writeFileSync(readyPath, JSON.stringify(ready, null, 2) + "\n");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
