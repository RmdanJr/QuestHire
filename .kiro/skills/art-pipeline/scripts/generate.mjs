#!/usr/bin/env node
/**
 * Generate candidate images with xAI Grok Imagine. Development only: the app never calls xAI.
 * Candidates go to .local/art-candidates/<id>/ (gitignored); pick one with `npm run art:promote`.
 *
 *   npm run art:generate -- --dry-run            show prompts and the cost estimate
 *   npm run art:generate -- --ids archivist      one asset, 3 variants
 *   npm run art:generate                         every asset without candidates yet
 *
 * Needs XAI_API_KEY in the environment (for example `node --env-file=.local/xai.env ...`).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { buildPrompt, estimateCost, parseArgs, selectAssets, ticksToUsd } from "./lib/prompts.mjs";

const ROOT = process.cwd();
const OUT = join(ROOT, ".local", "art-candidates");
const API = "https://api.x.ai/v1/images/generations";

async function generateOne(asset, variants, manifest, key) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: manifest.model,
      prompt: buildPrompt(asset),
      n: variants,
      aspect_ratio: asset.aspect,
      quality: manifest.quality,
      response_format: "b64_json",
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${asset.id}: HTTP ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  const dir = join(OUT, asset.id);
  mkdirSync(dir, { recursive: true });
  const files = [];
  body.data.forEach((img, i) => {
    const file = join(dir, `${i + 1}.jpg`);
    writeFileSync(file, Buffer.from(img.b64_json, "base64"));
    files.push(file);
  });
  return { files, costUsd: ticksToUsd(body.usage?.cost_in_usd_ticks) };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manifest = JSON.parse(readFileSync(join(ROOT, "src/lib/art/manifest.json"), "utf8"));
  let assets = selectAssets(manifest.assets, args.ids);
  if (args.skipExisting) {
    assets = assets.filter((a) => !existsSync(join(OUT, a.id)) || readdirSync(join(OUT, a.id)).length === 0);
  }
  const estimate = estimateCost(assets.length, args.variants, manifest.pricePerImageUsd);
  console.log(`${assets.length} assets x ${args.variants} variants, estimated $${estimate.toFixed(2)} (cap $${args.budget.toFixed(2)})`);
  if (args.dryRun) {
    for (const a of assets) console.log(`\n[${a.id}] ${a.aspect}\n${buildPrompt(a)}`);
    return;
  }
  if (estimate > args.budget) {
    console.error("Estimate is over the cap. Narrow --ids, lower --variants or raise --budget.");
    process.exit(1);
  }
  const key = process.env.XAI_API_KEY;
  if (!key) {
    console.error("XAI_API_KEY is not set. Run with: node --env-file=.local/xai.env ...");
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  let spent = 0;
  // Three at a time stays well under the 6 requests per second limit.
  for (let i = 0; i < assets.length; i += 3) {
    const batch = assets.slice(i, i + 3);
    const results = await Promise.allSettled(batch.map((a) => generateOne(a, args.variants, manifest, key)));
    results.forEach((r, j) => {
      const id = batch[j].id;
      if (r.status === "fulfilled") {
        const cost = r.value.costUsd ?? args.variants * manifest.pricePerImageUsd;
        spent += cost;
        appendFileSync(join(OUT, "log.jsonl"), JSON.stringify({ id, files: r.value.files.length, costUsd: cost, at: new Date().toISOString() }) + "\n");
        console.log(`ok  ${id}: ${r.value.files.length} candidates, $${cost.toFixed(3)}`);
      } else {
        console.error(`err ${r.reason instanceof Error ? r.reason.message : r.reason}`);
      }
    });
  }
  console.log(`Spent about $${spent.toFixed(2)}. Review .local/art-candidates/ and promote picks with npm run art:promote.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
