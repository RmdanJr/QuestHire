# Design Document

> Roadmap task 19 (stream E of the haunted overhaul). Workflow: requirements-first.

## Overview

The planner, the save format and the two new campaign rules are pure functions in `src/lib/game/`, in the same style as the existing scheduler, mastery and boss rules. The only UI change in this task is one question in the summoning circle plus a plan preview on its review step. The map, room, review and boss screens keep working unchanged on the new rules, and the integration pass wires the new parts into them (planned and available rooms on the map, oil and candles at the boss door, haunted questions in the review chamber).

Design choices:
- **Greedy fit in rank order.** Topics are taken from highest to lowest weight; each joins the plan if it still fits the budget. A topic that does not fit is skipped, not a stop sign, so a small topic further down can use leftover time. This keeps priority (a lower-ranked topic never takes time a higher-ranked one could use) and is easy to explain and test.
- **Even pace, not front-loading.** Planned topics are spread over the days at the pace `planned minutes / days`, which is at most the daily time. With equal-sized topics this reproduces the old scheduler (3 topics in 6 days land on days 1, 3 and 5).
- **Shortest topic when nothing fits.** If no single topic fits the budget, the shortest one is planned alone. It is the topic the greedy loop would pick with the smallest budget that fits anything, so more time never removes a top-ranked topic from the plan.
- **One save key, a version field inside.** The key stays `questhire.campaign.v1`, so an older build still reads a newer save (Zod objects drop unknown keys). The payload carries `version`; saves without one are version 1.
- **`missed` stays the haunted list.** Other streams already read `campaign.missed`; the new `haunts` array holds one record per id in the same order.
- **Content sync outside the root bundle.** `GameProvider` sits in the root layout, so anything it imports ships on every page. It loads the content sync with a dynamic `import()` and only when a save exists.

## Architecture

```mermaid
flowchart LR
  S[Summoning circle<br/>daily time] --> C[createCampaign]
  C --> P[planTopics]
  C --> V2[(Save v2)]
  V2 --> L[loadCampaign]
  V1[(Save v1)] --> L
  L -->|no version| M[migrateV1]
  L --> Y[syncWithContent<br/>lazy chunk]
  M --> Y
  Y --> G[GameProvider state]
  G --> R[Room, review, boss reducers]
  R -->|hauntQuestions, exorciseQuestions, earnOil| G
```

## Components and Interfaces

| File | Export | Purpose |
|---|---|---|
| `scheduler.ts` | `DAILY_MINUTE_OPTIONS`, `DEFAULT_MINUTES_PER_DAY` | Summon choices (15 to 120) and the default (30) |
| | `topicMinutes(def)` | Topic effort: `def.minutes`, else 15 quiz, 30 code, 40 design, 20 other |
| | `dailyMinutes(value)` | Daily time to plan with: whole minutes 1 to 1440, else 30 |
| | `practiceDays(today, interviewDate)` | Days before the interview, at least 1 |
| | `rankTopics(topics)` | Weight descending, content order on ties |
| | `planTopics(topics, days, minutesPerDay)` | The plan (`PlanDay[]`) |
| | `planOrder(plan)` | Planned ids in play order (unchanged) |
| `campaign.ts` | `createCampaign(input)` | Takes the optional `minutesPerDay`, plans with the budget |
| | `orderedTopics`, `availableTopics`, `isPlanned` | Planned rooms in play order; rooms outside the plan by rank |
| | `roomStatus` | `open`, `locked` and `cleared` for planned rooms, `available` for the others |
| | `bossUnlocked`, `bossPools` | Boss door and boss questions from the planned rooms |
| | `syncWithContent(campaign, today, defs?)` | Content sync on load (Requirement 7) |
| | `finishReview`, `finishBoss`, the other reducers | Haunt misses, exorcise and pay oil in review, burn bought candles in the boss fight |
| `haunts.ts` | `hauntQuestions`, `exorciseQuestions`, `hauntsOf`, `hauntLevel`, `reviewQueue`, `HAUNT_LEVEL_NAMES` | Haunted-question rules |
| `oil.ts` | `earnOil`, `rewardSolve`, `oilForSolve`, `oilSource`, `canBuyBossCandle`, `buyBossCandle`, constants | Lantern oil rules |
| `boss.ts` | `bossMaxHp(bossCandles)` | Base boss candles plus bought ones |
| `readiness.ts` | `campaignReadiness(campaign, today)` | Readiness over the planned rooms |
| `storage.ts` | `loadCampaign`, `saveCampaign`, `parseSave`, `STORAGE_KEY` | Versioned save with the v1 migration |
| `GameProvider.tsx` | (internal) | Load, migrate, sync in a lazy chunk, then mark ready |
| `SummonClient.tsx` | (UI) | Daily time select, review row and plan preview |

## Data Models

- `TopicDef.minutes?: number`: optional effort estimate for content authors (Tasks 17 and 18 can set it in their JSON).
- `Campaign` version 2 adds `version: 2`, `minutesPerDay`, `haunts: Haunt[]`, `oil`, `oilPaid: string[]` and `bossCandles`.
- `Haunt = { id, since, misses }`: question id, yyyy-mm-dd of the first miss, wrong answers while haunted.
- `PlanDay` is unchanged: `{ day, topicIds }`. A topic id missing from the plan is available.
- Constants: candle price 3 oil, at most 3 bought candles per boss fight, 1 oil per exorcism, 1 to 3 oil per first solve by difficulty, haunts grow one level every 2 days.

## Correctness Properties

*A property is a characteristic or behaviour that should hold across all valid executions of a system; it is a formal statement about what the system should do.*

### Property 1: Partition
*For any* topics, days and daily time, every planned id is one of the topics and appears once, and every other topic is available.
**Validates: Requirements 3.5, 3.6, 5.1**

### Property 2: Budget fit
*For any* input, the planned minutes are at most `days x minutesPerDay`, unless no topic fits, in which case the plan is the shortest topic alone.
**Validates: Requirements 3.2, 3.4**

### Property 3: Daily time
*For any* plan within budget, a player who practises the daily time, in plan order and never before a topic's day, finishes by the last day.
**Validates: Requirements 4.2, 4.3**

### Property 4: Priority
*For any* input, planned weights never increase along the plan, ties keep content order, and a topic is left out only if it does not fit after the higher-ranked planned ones.
**Validates: Requirements 3.1, 3.3, 4.1**

### Property 5: More time keeps the top topics
*For any* input, raising the daily time never shortens the run of top-ranked topics that are all planned.
**Validates: Requirements 3.1, 3.2**

### Property 6: Days
*For any* input, days are within 1..days, strictly ascending and never empty, and the plan is empty only when there are no topics.
**Validates: Requirements 3.6, 4.1, 4.4**

### Property 7: Migration keeps everything
*For any* version 1 save, loading gives version 2 with every version 1 field equal, the default daily time, no oil or candles, and one haunting per missed id; saving and loading it again gives the same campaign.
**Validates: Requirements 6.2, 6.5**

### Property 8: Round trip
*For any* version 2 campaign, save then load gives an equal campaign.
**Validates: Requirement 6.5**

### Property 9: Content sync
*For any* change of content, the synced campaign has exactly the content's topics, kept progress is untouched, new topics are fresh and outside the plan, the plan only loses removed ids (or is planned again when emptied), and a second sync returns the same object.
**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

### Property 10: Oil ledger
*For any* sequence of rewards and purchases, oil never drops below 0, bought candles stay within 0..3, each source pays once, and oil plus 3 per candle equals the first payouts.
**Validates: Requirements 8.3, 8.4, 8.5, 8.6**

### Property 11: Haunting model
*For any* sequence of misses and review rounds, the haunting records equal a plain model (first miss sets the date, later misses add one, only a review exorcises), and the records match the missed list in order.
**Validates: Requirements 9.1, 9.2, 9.5**

### Property 12: Haunt level and review order
*For any* haunting, the level is within 1..3 and never drops with more misses or more days; the review queue lists each haunted id once, strongest first, then oldest.
**Validates: Requirements 9.3, 9.4**

### Property 13: Whole campaign
*For any* sequence of scouts, reviews, solves, purchases and boss fights on a real campaign, haunting records match the missed list, oil stays at or above 0 and paid sources are unique.
**Validates: Requirements 8.6, 9.5**

## Error Handling

- Bad daily times, days, topic minutes or candle counts are replaced by safe defaults rather than rejected.
- `parseSave` returns `null` for non-objects, unknown versions and wrong shapes; `loadCampaign` also catches JSON and storage errors.
- `syncWithContent` returns the same object when nothing changed. If the content chunk fails to load, the provider keeps the save as it is.
- Rewards with a zero, negative or non-finite amount pay nothing and do not mark the source as paid.

## Testing Strategy

- fast-check properties: `scheduler.test.ts` (1 to 6), `storage.test.ts` (7, 8), `campaign.test.ts` (9, 13 and the plan split per interview type), `oil.test.ts` (10), `haunts.test.ts` (11, 12).
- A real version 1 save, generated with the pre-planner code, lives in `tests/fixtures/campaign/v1-save.json`. It is loaded by the storage tests, played through a mastery check in `tests/campaign-planner.test.tsx`, and used by `tests/game-provider.test.tsx` for the lazy sync and its fallback.
- `tests/campaign-planner.test.tsx` covers the summon question, the plan preview and a removed planned room that would otherwise seal the boss door.

## Integration notes

- Map: show `orderedTopics` as the path and `availableTopics` as a separate list; `roomStatus` returns `available` for the latter. The room page needs a way to enter an available room (for example a topic query parameter).
- Boss: use `bossPools(campaign)`, `bossMaxHp(campaign.bossCandles)` and `campaignReadiness(campaign, today)`; offer `buyBossCandle` at the door when `canBuyBossCandle` is true.
- Review chamber: order questions with `reviewQueue(campaign, today)`; show `hauntLevel` and `HAUNT_LEVEL_NAMES`.
- Code duel: call `rewardSolve(campaign, problemId, level)` on a solve.
- Content: set `minutes` on topics whose rooms take longer or shorter than the kind default.
