#!/usr/bin/env node
/** `npm run art:check`: manifest, size budgets, sound licenses and credits. */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { findAssetProblems } from "./lib/check.mjs";

export function checkAssets(root) {
  const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
  const creditsPath = join(root, "CREDITS.md");
  return findAssetProblems({
    manifest: read("src/lib/art/manifest.json"),
    ready: read("src/lib/art/ready.json"),
    sounds: read("src/lib/sound/manifest.json"),
    credits: existsSync(creditsPath) ? readFileSync(creditsPath, "utf8") : "",
    fileSize: (publicPath) => {
      const full = join(root, "public", publicPath);
      return existsSync(full) ? statSync(full).size : null;
    },
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = checkAssets(process.cwd());
  if (problems.length > 0) {
    console.error(`Asset check failed:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log("Asset check OK.");
}
