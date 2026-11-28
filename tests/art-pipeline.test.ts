import { mkdirSync, mkdtempSync, rmSync, writeFileSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkAssets } from "../.kiro/skills/art-pipeline/scripts/check-assets.mjs";
import { findAssetProblems, MIN_ART_IMAGES, REQUIRED_ART_IDS } from "../.kiro/skills/art-pipeline/scripts/lib/check.mjs";
import {
  buildPrompt, estimateCost, NEGATIVE, OUTPUT, parseArgs, selectAssets, STYLE, ticksToUsd,
} from "../.kiro/skills/art-pipeline/scripts/lib/prompts.mjs";
import manifest from "@/lib/art/manifest.json";

describe("prompts", () => {
  it("adds the shared style, framing and negatives to every subject", () => {
    for (const asset of manifest.assets) {
      const prompt = buildPrompt(asset as Parameters<typeof buildPrompt>[0]);
      expect(prompt).toContain(STYLE);
      expect(prompt).toContain(NEGATIVE);
      expect(prompt.charAt(0)).toBe(prompt.charAt(0).toUpperCase());
    }
    expect(() => buildPrompt({ kind: "poster" as never, subject: "x" })).toThrow("Unknown asset kind");
  });

  it("selects assets by id and rejects unknown ids", () => {
    const assets = [{ id: "a" }, { id: "b" }];
    expect(selectAssets(assets, [])).toEqual(assets);
    expect(selectAssets(assets, ["b"])).toEqual([{ id: "b" }]);
    expect(() => selectAssets(assets, ["c"])).toThrow("Unknown asset id: c");
  });

  it("estimates cost and converts xAI ticks", () => {
    expect(estimateCost(26, 3, 0.04)).toBe(3.12);
    expect(ticksToUsd(400_000_000)).toBe(0.04);
    expect(ticksToUsd(undefined)).toBeNull();
  });

  it("parses arguments with safe defaults and rejects bad values", () => {
    expect(parseArgs([])).toEqual({ ids: [], variants: 3, budget: 5, dryRun: false, skipExisting: true });
    expect(parseArgs(["--ids", "a, b", "--variants", "2", "--budget", "1.5", "--dry-run", "--force"])).toEqual({
      ids: ["a", "b"], variants: 2, budget: 1.5, dryRun: true, skipExisting: false,
    });
    expect(() => parseArgs(["--variants", "11"])).toThrow("--variants");
    expect(() => parseArgs(["--budget", "0"])).toThrow("--budget");
    expect(() => parseArgs(["--nope"])).toThrow("Unknown argument");
  });
});

type Facts = Parameters<typeof findAssetProblems>[0];

const fullSet = (): Facts["manifest"]["assets"] => [
  "hero", ...REQUIRED_ART_IDS,
  ...Array.from({ length: MIN_ART_IMAGES - REQUIRED_ART_IDS.length - 1 }, (_, i) => `extra-${i}`),
].map((id) => ({ id, kind: "portrait", aspect: "3:4", alt: "A hero", subject: "a brave hero holding a lantern" }));

const base = (): Facts => ({
  manifest: { assets: fullSet() },
  ready: { assets: [{ id: "hero", file: "/art/hero.webp", model: "m", chosen: "1" }] },
  sounds: { sounds: [{ id: "s", file: "/sound/s.mp3", license: "CC0-1.0", url: "https://x/s", author: "k" }] },
  credits: "AI-generated art. Sound from https://x/s",
  fileSize: (p: string): number | null => {
    if (p === "/art/hero.webp") return 1000;
    return p === "/sound/s.mp3" ? 10 : null;
  },
});

describe("findAssetProblems", () => {
  it("passes a healthy set", () => {
    expect(findAssetProblems(base())).toEqual([]);
  });

  it.each(REQUIRED_ART_IDS)("fails when %s is missing from the set", (id) => {
    const facts = base();
    facts.manifest.assets = facts.manifest.assets.map((a) => (a.id === id ? { ...a, id: "renamed" } : a));
    expect(findAssetProblems(facts)).toContain(`Set coverage: manifest lacks "${id}"`);
  });

  it("fails below the minimum image count and passes at it", () => {
    const facts = base();
    expect(facts.manifest.assets).toHaveLength(MIN_ART_IMAGES);
    facts.manifest.assets.pop();
    expect(findAssetProblems(facts)).toContain(
      `Set coverage: ${MIN_ART_IMAGES - 1} images, at least ${MIN_ART_IMAGES} required`,
    );
  });

  it("flags manifest problems", () => {
    const facts = base();
    facts.manifest.assets.push(
      { id: "hero", kind: "portrait", aspect: "3:4", alt: "x", subject: "a brave hero holding a lantern" },
      { id: "odd", kind: "poster", aspect: "1:1", alt: "", subject: "short" },
    );
    const problems = findAssetProblems(facts);
    expect(problems).toEqual(expect.arrayContaining([
      "Duplicate art ids: hero",
      'odd: unknown kind "poster"',
      "odd: subject prompt is missing or too short",
      "odd: needs alt text",
    ]));
  });

  it("flags missing, oversized, unlisted and uncredited art", () => {
    const facts = base();
    facts.ready.assets.push({ id: "ghost", file: "/art/ghost.webp", model: "m", chosen: "1" });
    facts.ready.assets[0].model = "";
    facts.fileSize = (p) => (p === "/art/hero.webp" ? OUTPUT.portrait.maxBytes + 1 : p === "/sound/s.mp3" ? 10 : null);
    facts.credits = "Sound from https://x/s";
    const problems = findAssetProblems(facts);
    expect(problems).toEqual(expect.arrayContaining([
      'ready.json lists "ghost", which is not in the manifest',
      expect.stringContaining("over the 200 KB budget"),
      "hero: missing the model used, needed for the AI-art credit",
      "CREDITS.md must say the art is AI-generated",
    ]));
    facts.fileSize = () => null;
    expect(findAssetProblems(facts)).toEqual(expect.arrayContaining(["hero: /art/hero.webp is missing", "Sound s: /sound/s.mp3 is missing"]));
  });

  it("flags the total art budget", () => {
    const facts = base();
    facts.manifest.assets = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, kind: "scene", aspect: "16:9", alt: "", subject: "a wide haunted library hall" }));
    facts.ready.assets = facts.manifest.assets.map((a) => ({ id: a.id, file: `/art/${a.id}.webp`, model: "m", chosen: "1" }));
    facts.fileSize = (p) => (p.startsWith("/art/") ? 300_000 : 10);
    expect(findAssetProblems(facts)).toContain("All art is 9 MB, over the 8 MB budget");
  });

  it("only allows CC0 sound with a credit link", () => {
    const facts = base();
    facts.sounds.sounds[0].license = "CC-BY-NC-4.0";
    facts.credits = "AI-generated";
    expect(findAssetProblems(facts)).toEqual(expect.arrayContaining([
      "Sound s: license CC-BY-NC-4.0 is not allowed (CC0 only)",
      "Sound s: CREDITS.md does not link https://x/s",
    ]));
  });
});

describe("checkAssets on disk", () => {
  let dir = "";
  afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

  it("passes for this repo", () => {
    expect(checkAssets(process.cwd())).toEqual([]);
  });

  it("reports a missing CREDITS.md and missing files in a copy", () => {
    dir = mkdtempSync(join(tmpdir(), "art-"));
    mkdirSync(join(dir, "src/lib"), { recursive: true });
    cpSync("src/lib/art", join(dir, "src/lib/art"), { recursive: true });
    cpSync("src/lib/sound", join(dir, "src/lib/sound"), { recursive: true });
    writeFileSync(join(dir, "placeholder"), "");
    const problems = checkAssets(dir);
    expect(problems).toContain("CREDITS.md must say the art is AI-generated");
    expect(problems.some((p: string) => p.endsWith("is missing"))).toBe(true);
  });
});

import fc from "fast-check";

describe("manifest round trip", () => {
  const word = fc.stringMatching(/^[a-z][a-z0-9-]{2,12}$/);
  const entry = fc.record({
    kind: fc.constantFrom("portrait", "scene", "icon"),
    aspect: fc.constantFrom("3:4", "16:9", "1:1"),
    alt: word,
    subject: fc.stringMatching(/^[a-z ]{20,60}$/),
  });
  const validFacts = fc.uniqueArray(word, { minLength: 1, maxLength: 8 }).chain((ids) =>
    fc.tuple(...ids.map(() => entry)).map((entries): Facts => ({
      manifest: { assets: ids.map((id, i) => ({ id, ...entries[i] })) },
      ready: { assets: ids.map((id) => ({ id, file: `/art/${id}.webp`, model: "m", chosen: "1" })) },
      sounds: { sounds: [{ id: "s", file: "/sound/s.mp3", license: "CC0-1.0", url: "https://x/s", author: "k" }] },
      credits: "AI-generated art. Sound from https://x/s",
      fileSize: (p: string): number | null => (p.startsWith("/art/") ? 1000 : p === "/sound/s.mp3" ? 10 : null),
    })),
  );

  // Feature: art-pipeline, round trip. Validates: Requirements 9.6
  it("serializes, parses and validates to an equal manifest", () => {
    fc.assert(
      fc.property(validFacts, (facts) => {
        const parsed = JSON.parse(JSON.stringify(facts.manifest));
        expect(parsed).toEqual(facts.manifest);
        // Set coverage (requirements 3.2 to 3.6) is tested separately; this checks the per-entry rules.
        const problems = findAssetProblems({ ...facts, manifest: parsed }).filter((p: string) => !p.startsWith("Set coverage:"));
        expect(problems).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });
});
