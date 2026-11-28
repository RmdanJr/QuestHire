# Art pipeline: tasks

> Written after delivery as a record. Items map to the requirement numbers in `requirements.md`.

- [x] 1. Check image tool terms and prices, set the generation budget (R1)
- [x] 2. Style guide and prompt template in `.kiro/steering/art-style.md` (R2)
- [x] 3. Art and sound manifests, `ready.json` and `CREDITS.md` (R9)
- [x] 4. Pipeline scripts with `npm run` aliases: generate, promote, icons, check (R10)
- [x] 5. Manifest check wired into `npm run check` (R11)
- [x] 6. Generate, curate and promote 26 illustrations within the size budget (R3, R4)
- [x] 7. `Art` and `SceneBackground` components with lazy loading, reserved size, alt handling and placeholder (R5, R6, R13)
- [x] 8. Add 7 CC0 sounds and the `SoundProvider` (R7, R8, changed: always on, no toggle)
- [x] 9. Gallery shows every image and sound with credits (R12, R14)
- [x] 10. Landing page shows an illustration and loads no audio at start (R5, R13)
- [x] 11. Tests: `tests/art-pipeline.test.ts` and `tests/art-and-sound.test.tsx`
- [ ] 12. Reach 50 to 70 images (R3.6, superseded: 26 shipped). Add more only if the demo needs it.
- [ ] 13. Review sound autoplay and the missing stop control against WCAG 1.4.2 before submission (R8, see Task 15)
