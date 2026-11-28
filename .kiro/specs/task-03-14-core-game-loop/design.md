# Core game loop: design

## Architecture
Pure rules in `src/lib/game/`, content in `src/lib/content/`, UI in `src/components/game/` and `src/app/`. The browser holds one `Campaign` object, saved to `localStorage` and validated with Zod on load. No server state.

```
SummonClient -> createCampaign -> GameProvider (localStorage)
CampaignClient (map) -> RoomClient -> ScoutRun | LoreReader | QuizBattle | CodeDuel | DesignStudio
                      -> BossClient (composeBoss) -> improvementReport
                      -> ReviewClient (finishReview)
```

## Modules
| Module | Responsibility |
|---|---|
| `scheduler.ts` | `schedule(topics, days)`: topic i on day `1 + floor(i*days/n)` after sorting by weight |
| `weights.ts` | topic weight from JD keywords and resume skills, clamped to [0.2, 6] |
| `staircase.ts` | scout state machine, levels 1 to 3, five questions |
| `battle.ts` | candle HP state machine shared by battle, check, review and boss |
| `mastery.ts`, `xp.ts`, `readiness.ts` | mastery blend, XP and level, streak, decayed weighted readiness |
| `campaign.ts` | reducers: `completeScout`, `finishBattle`, `finishCheck`, `finishProject`, `finishReview`, `finishBoss` |
| `boss.ts` | boss question selection by weight and readiness |
| `src/lib/code-runner/` | `runTests`, Web Worker wrapper, Judge0 client (unused until Task 10 infra) |
| `src/lib/resume/read-file.ts` | resume upload: checks size and file signature, then PDF via `unpdf`, DOCX via `mammoth`, both loaded on demand in the browser |
| `src/lib/llm/` | `LLMClient`, Bedrock adapter, `generateValidated`, token cap |

## Decisions
- Offline first: every graded answer is code-graded, so the demo costs nothing and works without AWS.
- Code runs in a Worker because the sandbox cannot host Judge0 and server-side `eval` of user code is unsafe.
- Hidden tests report only pass or fail.
- The LLM route answers 503 with `fallback: true` when unconfigured, so the UI never blocks on it.

## Testing
fast-check for rules, Testing Library flows for each page (scout to boss), mocked Bedrock and Judge0, route tests for the critique endpoint.
