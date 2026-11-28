---
inclusion: fileMatch
fileMatchPattern: ["src/lib/art/**", "public/art/**", ".kiro/skills/art-pipeline/**", "src/components/art/**"]
---

# Art style guide (Task 2)

One style for every image so the set reads as one storybook. The prompt template in `.kiro/skills/art-pipeline/scripts/lib/prompts.mjs` adds the shared style text below to each subject in `src/lib/art/manifest.json`. Change the style there, not per asset.

## Look
- Dark storybook illustration, painterly, visible brush texture, soft edges. Not photoreal, not 3D render, not anime, not pixel art.
- Palette from `src/design/tokens.ts`: deep purple and near-black shadows (`void` #0d0a14, `crypt` #17111f), warm candlelight accents (`candle` #ffb44a, `ember` #ff7a3d), teal ghost light (`ghost` #4fd1c5), parchment highlights (#f1e6cf).
- Spooky but friendly: eerie, never gory. No blood, no gore, no real people, no logos, no readable text.
- Light comes from candles and lanterns, with teal rim light on ghosts.

## Framing by kind
| Kind | Aspect | Output | Framing |
|---|---|---|---|
| `portrait` | 3:4 or 2:3 | 768 px wide WebP | Single subject, centered, full figure or three-quarter, plain dark vignette background so it blends into panels |
| `scene` | 16:9 | up to 1600 px wide WebP (1280 from 1K output) | Wide establishing shot, darker in the center and top so overlaid text stays readable |
| `icon` | 1:1 | 256 px WebP | Single object, centered, plain dark background |

## App icon
`app-icon` is the brand mark: an amber flame in a keyhole on a purple medallion with a teal rim. Judge candidates at 16 and 32 px, not full size. Rebuild the tab and home-screen icons with `npm run art:icons -- <n>`.

## Rules
- Scenes sit behind text under a dark overlay (`SceneBackground`), so contrast comes from the tokens, not the image. Never put text inside images; the boss door plaque is blank and the app overlays the company name.
- Decorative scenes use empty `alt`. Portraits and icons that carry meaning have `alt` text in the manifest.
- Size budget, enforced by `npm run art:check`: 350 KB per scene, 200 KB per portrait, 60 KB per icon, 8 MB for all art.
- AI-generated art must be labelled as such in `CREDITS.md` (xAI terms forbid passing output off as human-made).
