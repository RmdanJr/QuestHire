---
name: art-pipeline
description: Generate, curate and check QuestHire's illustrations with xAI Grok Imagine, and check the CC0 sound set. Use when adding or replacing art in public/art, changing the art style, or when npm run art:check fails.
license: MIT
compatibility: Node 22+, run from the repo root; generation needs XAI_API_KEY
---

# Art pipeline

Images are generated once during development. The deployed app only serves the committed WebP files and never calls xAI.

## Commands
| Command | What it does |
|---|---|
| `npm run art:generate -- --dry-run` | Prints every prompt and the cost estimate. No API calls |
| `npm run art:generate -- --ids archivist,boss-door` | Generates 3 candidates per asset into `.local/art-candidates/<id>/` (gitignored). Skips assets that already have candidates unless `--force` |
| `npm run art:promote -- archivist=2` | Resizes candidate 2 to WebP under its size budget, writes `public/art/archivist.webp`, records it in `src/lib/art/ready.json` |
| `npm run art:icons -- 2` | Builds `src/app/favicon.ico` (16/32/48 px), `icon.png` (192 px) and `apple-icon.png` (180 px) from `app-icon` candidate 2: crops to the medallion, transparent round corners (solid for Apple), palette PNG to stay small |
| `npm run art:check` | Checks ids, alt text, size budgets, AI-art credit, sound files, CC0 licenses and credit links. Part of `npm run check` |

`art:generate` reads `XAI_API_KEY` from `.local/xai.env` (gitignored). It refuses to start when the estimate is over `--budget` (default $5). Spend is logged to `.local/art-candidates/log.jsonl` from xAI's reported `cost_in_usd_ticks`.

## Files
- `src/lib/art/manifest.json`: model, price, and every asset (id, kind, aspect, alt, subject).
- `src/lib/art/ready.json`: promoted assets. The `Art` and `SceneBackground` components show a placeholder for anything not listed here.
- `src/lib/sound/manifest.json`: sound files with source, author, license and URL.
- `scripts/lib/prompts.mjs`: shared style text and per-kind framing and size budgets. The style guide is `.kiro/steering/art-style.md`.

## Rules
- Change the style in `prompts.mjs` and the steering file, not per asset.
- Never commit candidates, only promoted WebP files.
- Art must be credited as AI-generated in `CREDITS.md`; sound must be CC0 and linked there.
