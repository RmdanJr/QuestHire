# Implementation Plan: Art pipeline

## Overview

Tasks 1 to 11 and 17 record what shipped. Tasks 12 to 16 close the gaps found by comparing the existing tests to `requirements.md`. Requirements 8 and 12 (mute toggle) are superseded by the always-on sound decision, so no task covers a toggle.

## Tasks

- [x] 1. Check image tool terms and prices, set the generation budget
  - Recorded in `.kiro/steering/research-and-licenses.md`; budget enforced by `art:generate`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
- [x] 2. Write the style guide and prompt template
  - `.kiro/steering/art-style.md`, prompt builder in `.kiro/skills/art-pipeline/scripts/`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
- [x] 3. Create the art and sound manifests, `ready.json` and `CREDITS.md`
  - _Requirements: 9.1, 9.2, 9.3, 9.4_
- [x] 4. Build the pipeline scripts with `npm run` aliases
  - `art:generate`, `art:promote`, `art:icons`, `art:check`; candidates go to a gitignored folder and never overwrite committed files
  - _Requirements: 4.1, 4.2, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_
- [x] 5. Wire the manifest check into `npm run check`
  - Missing, unlisted, duplicate, oversized and uncredited files fail; runs offline
  - _Requirements: 4.3, 4.4, 6.3, 7.4, 7.5, 9.5, 9.7, 9.8, 9.9, 9.10, 11.1, 11.2, 11.3_
- [x] 6. Generate, curate and promote 26 illustrations within the size budget
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8, 4.1_
- [x] 7. Build the `Art` and `SceneBackground` components
  - Lazy loading, reserved size, alt or `aria-hidden`, token-colored placeholder
  - _Requirements: 5.1, 5.5, 5.6, 6.1, 6.2, 6.4, 13.1, 13.4_
- [x] 8. Add 7 CC0 sounds and the `SoundProvider`
  - Ambient loop starts on the first gesture and keeps playing; blocked playback is caught; no toggle
  - _Requirements: 7.1, 7.2, 7.3, 7.6, 7.7, 8.8, 8.9_
- [x] 9. Show every image and sound with credits in the gallery
  - _Requirements: 12.1, 12.2, 12.3, 12.7, 12.8, 14.2, 14.3_
- [x] 10. Show an illustration on the landing page
  - _Requirements: 5.2, 13.5_
- [x] 11. Write tests for the pipeline, components and sound provider
  - `tests/art-pipeline.test.ts` and `tests/art-and-sound.test.tsx`
- [ ] 12. Add a property test for the manifest round trip
  - Use fast-check: serialize a generated manifest to JSON, parse and validate it, expect an equal object
  - Add the test to `tests/art-pipeline.test.ts`
  - _Requirements: 9.6_
- [ ] 13. Check set coverage in `art:check`
  - Fail when the manifest lacks a costume per listed role, an Archivist, a boss door, a map backdrop or a battle backdrop (a guardian per interview type is already tested)
  - Replace the 50 to 70 image count with a minimum that matches the shipped set, and record it in `requirements.md`
  - Add failing and passing cases to `tests/art-pipeline.test.ts`
  - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6_
- [ ] 14. Add a gallery test
  - Render `/gallery`; assert images are grouped by category, each shows its id and credit line, sounds are listed with a credit line, and no mute toggle exists
  - Put it in `tests/art-and-sound.test.tsx` or a new `tests/gallery.test.tsx`
  - _Requirements: 12.1, 12.2, 12.3, 12.8, 14.3_
- [ ] 15. Add a landing page test
  - Assert at most one eager image and no audio import at first render
  - _Requirements: 5.2, 5.3_
- [ ] 16. Add the art caption and placeholder text pairs to `contrastPairs`
  - Check which text and background pairs `Art` and the gallery caption use; add any missing pair to `src/design/tokens.ts` so `tokens.test.ts` enforces 4.5:1
  - _Requirements: 13.2_
- [x] 17. Link `CREDITS.md` from the README
  - Already present in `README.md`
  - _Requirements: 14.1_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["12", "13", "14", "15", "16"] }
  ]
}
```

## Notes

- Tasks 12 to 16 are independent and touch different tests, so they can run in any order.
- Task 13 changes the image count rule, so update `requirements.md` criterion 3.6 in the same change.
- Run `npm run check` after each task.