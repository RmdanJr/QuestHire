# Implementation Plan: Campaign planner

## Overview

Rules first (pure functions with property tests), then the save format, then the provider and the summoning circle, then docs. The map and fight screens for these rules are wired in the integration pass after Tasks 16 to 19 land.

## Tasks

- [x] 1. Extend the types
  - `TopicDef.minutes`, `Haunt`, `CAMPAIGN_VERSION`, and the version 2 `Campaign` fields (`version`, `minutesPerDay`, `haunts`, `oil`, `oilPaid`, `bossCandles`)
  - _Requirements: 2.1, 5.1, 6.1, 8.3, 9.5_
- [x] 2. Build the planner in `scheduler.ts`
  - [x] 2.1 `topicMinutes`, `dailyMinutes`, `practiceDays`, `rankTopics`, `planTopics` (greedy fit in rank order, even pace, shortest topic alone when nothing fits)
    - _Requirements: 1.5, 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.1, 4.2, 4.4_
  - [x] 2.2 Property tests for Properties 1 to 6
    - **Property 1: Partition**, **Property 2: Budget fit**, **Property 3: Daily time**, **Property 4: Priority**, **Property 5: More time keeps the top topics**, **Property 6: Days**
    - **Validates: Requirements 3.1 to 3.6, 4.1 to 4.4**
- [x] 3. Campaign rules in `campaign.ts`
  - [x] 3.1 `createCampaign` with the daily time; `availableTopics`, `isPlanned`, `roomStatus` with `available`; `bossUnlocked` and `bossPools` from the plan; `campaignReadiness` in `readiness.ts`
    - _Requirements: 1.4, 5.1 to 5.7_
  - [x] 3.2 Tests for the plan split per interview type, room status, boss door, boss pools and readiness
    - _Requirements: 5.1 to 5.7_
- [x] 4. Lantern oil in `oil.ts` and `bossMaxHp` in `boss.ts`
  - [x] 4.1 `earnOil`, `rewardSolve`, `oilForSolve`, `oilSource`, `canBuyBossCandle`, `buyBossCandle`; `finishReview` pays exorcisms, `finishBoss` burns bought candles
    - _Requirements: 8.1 to 8.8_
  - [x] 4.2 Property test for Property 10 and examples for prices, caps and the boss candles
    - **Property 10: Oil ledger**
    - **Validates: Requirements 8.3 to 8.7**
- [x] 5. Haunted questions in `haunts.ts`
  - [x] 5.1 `hauntQuestions`, `exorciseQuestions`, `hauntsOf`, `hauntLevel`, `reviewQueue`; reducers haunt every miss and only the review chamber exorcises
    - _Requirements: 9.1 to 9.5_
  - [x] 5.2 Property tests for Properties 11, 12 and 13
    - **Property 11: Haunting model**, **Property 12: Haunt level and review order**, **Property 13: Whole campaign**
    - **Validates: Requirements 8.6, 9.1 to 9.5**
- [x] 6. Save format version 2 and the version 1 migration in `storage.ts`
  - [x] 6.1 Version dispatch, `migrateV1`, same key; a fixture saved by the pre-planner code in `tests/fixtures/campaign/v1-save.json`
    - _Requirements: 6.1 to 6.6_
  - [x] 6.2 Property tests for Properties 7 and 8, plus corrupt, unknown-version and blocked-storage cases
    - **Property 7: Migration keeps everything**, **Property 8: Round trip**
    - **Validates: Requirements 6.2, 6.4, 6.5**
- [x] 7. Content sync
  - [x] 7.1 `syncWithContent`; `GameProvider` loads it with a dynamic import only when a save exists and falls back to the save if the chunk fails
    - _Requirements: 7.1 to 7.6_
  - [x] 7.2 Property test for Property 9; provider tests for the sync and the fallback; a UI test where a removed room no longer seals the boss door
    - **Property 9: Content sync**
    - **Validates: Requirements 7.1 to 7.4, 7.6**
- [x] 8. Daily practice time in the summoning circle
  - Labelled select with 15 to 120 minutes (default 30), a review row and the plan preview; tests in `tests/campaign-planner.test.tsx`
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
- [x] 9. Docs and Kiro files
  - Task 19 in `roadmap.md` and the stale "Current status" lines fixed; the spec listed in `.kiro/README.md`; new rule files in `structure.md`; a gotcha in `dev-environment.md`; `docs/kiro-usage-log.md`
- [x] 10. Verify with `npm run check` and `npm run build`

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "4", "5"] },
    { "id": 2, "tasks": ["3", "6"] },
    { "id": 3, "tasks": ["7", "8"] },
    { "id": 4, "tasks": ["9", "10"] }
  ]
}
```

## Notes

- The PostTaskExec hooks do not fire for workflow runs, so `npm run check` and the roadmap update were done by hand.
- Not in this task: showing available rooms, oil, candles and haunt levels on the map, boss door and review screens (integration pass), changing the daily time after summoning, and adding new content topics to an existing plan (they stay available).
