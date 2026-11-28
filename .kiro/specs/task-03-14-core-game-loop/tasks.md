# Core game loop: tasks

> Scope: this one spec covers roadmap Tasks 3 to 14 in reduced form (5, 6, 7, 8, 9 and 14 in full; 3, 4, 10, 11, 12 and 13 partly). It was written for a single build pass, not one spec per task. Per-task specs for the unfinished parts (3 spike, 4 auth and S3, 10 Judge0 on EC2, 11 Blind 75, 12 diagrams, 13 Monaco) and for Task 15 are still to be created in Kiro's spec UI when each starts. Task 2 has its own spec: `task-02-art-pipeline`

- [x] 1. Game rules with property tests (scheduler, staircase, mastery, XP, streak, readiness, battle, boss)
- [x] 2. Content bank: 15 topics across 5 interview types, 5 code problems, 3 design scenarios with attribution
- [x] 3. Campaign state, reducers and validated `localStorage` storage
- [x] 4. Summoning circle: resume skills, invite parsing, validation
- [x] 5. Dungeon map: hourglass, moon, level, streak, rooms, boss door
- [x] 6. Room flow: scout, lore, battle, mastery check, review chamber
- [x] 7. Code duel with Web Worker runner and Judge0 client
- [x] 8. Design Studio with rubric grading and optional AI critique
- [x] 9. Boss fight and improvement report
- [x] 10. LLMClient, Bedrock adapter, validate-and-retry, token cap, critique route
- [x] 11. Verify the Amplify preview in a real browser (Worker, localStorage, time limit): passed on PR #5 with no console errors
- [x] 12. Resume upload: PDF and DOCX parsing in the browser, with fixture tests
- [ ] 13. Follow-ups needing the owner: AWS access for the model spike, Judge0 on EC2, Blind 75 dataset check (art and sound are done in Task 2)
