# Art pipeline: design

> Written after delivery to record how Task 2 was built. It did not guide the build step by step. Requirements that changed are marked superseded in `requirements.md`.

## Overview
Illustrations are generated with xAI Grok Imagine, curated by hand, optimized to WebP and registered in a manifest. Sound files are CC0 and play through a small provider. Everything is checked by one script that runs in `npm run check`.

## Components
| Part | Location | Role |
|---|---|---|
| Style rules and size budget | `.kiro/steering/art-style.md` | Art direction, palette from design tokens, negative prompts, budgets |
| Art manifest | `src/lib/art/manifest.json` | One entry per subject with id, category, prompt, alt text or decorative flag |
| Promoted list | `src/lib/art/ready.json` | Ids whose optimized file is committed under `public/art/` |
| Sound manifest | `src/lib/sound/manifest.json` | Sound ids, files, volumes, source and license |
| `Art`, `SceneBackground` | `src/components/art/` | Render a manifest entry with lazy loading, reserved size and alt handling |
| `SoundProvider` | `src/components/sound/` | Loads a sound on first play; starts the ambient loop on the first click, tap or key press |
| Credits | `CREDITS.md` | Source and license for every asset |
| Gallery | `src/app/gallery/` | Shows every image and sound with its credit line |

## Scripts (skill `art-pipeline`)
Exposed as `npm run` aliases. Code is in `.kiro/skills/art-pipeline/scripts/`.
- `art:generate`: builds each prompt from the style text plus the subject, prints the cost estimate, and writes candidates to a gitignored folder. The key comes from `.local/xai.env`. A repeated subject id writes a new candidate and never overwrites a committed file.
- `art:promote`: converts a chosen candidate to WebP, writes it under `public/art/`, and updates `ready.json`.
- `art:icons`: rebuilds the tab and home-screen icons from the brand mark.
- `art:check`: validates the manifests against the files (see below). It runs without network or credentials and is part of `npm run check`.

## Data flow
1. Add a subject to the art manifest.
2. `art:generate` writes candidates; the curator picks one by eye.
3. `art:promote` optimizes it and registers it.
4. `art:check` confirms files, sizes, alt text and credits.
5. Components read the manifest; the gallery lists everything.

## Manifest check rules
- Every entry's file exists and every file under `public/art/` and `public/sound/` has an entry.
- No duplicate ids or paths.
- Size per image within budget: 350 KB per scene, 200 KB per portrait, 60 KB per icon, 8 MB for all art.
- Every image has alt text or is marked decorative.
- Every sound has an allowed license (CC0) and a credit entry.
- `CREDITS.md` lists every id.

## Error handling
- Generation errors or empty results are reported per subject and the run continues.
- A run that would exceed the generation budget stops before sending requests.
- Blocked audio playback is caught and does not throw.
- A failed image load shows a token-colored placeholder of the same size.

## Testing
- `tests/art-pipeline.test.ts` covers the pipeline scripts and manifest rules.
- `tests/art-and-sound.test.tsx` covers the art and sound components and the gallery.
- `art:check` runs on every `npm run check` and in CI.

## Decisions
- Image tool: Grok Imagine. 78 candidates cost 3.12 USD; 26 were kept.
- Sound is always on with no toggle (decided Nov 28). This replaces the mute toggle in requirements 8 and 12. The accessibility trade-off is recorded in `theme-and-ui.md`.
- Original files are never committed. Only optimized WebP is.
