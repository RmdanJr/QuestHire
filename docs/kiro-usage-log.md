# Kiro usage log

A running record of how Kiro was used to build QuestHire. It feeds the Kiroween "how Kiro was used" write-up (Task 15). Append to it at the end of each session: what feature, what it was used for, and what changed because of it.

## Session 1 (Nov 12, 2026): planning, foundation, CI and first deploy

### Planning in chat (vibe mode) before any code
- Iterated on the idea with Kiro over many rounds of structured questions: theme, inputs, interview types, learning loop, stack, LLM provider, code execution, problem sources and licensing.
- Kiro checked facts on the web instead of assuming: Grok and Bedrock structured-output rules and prices, Piston's closed public API, Judge0 features, Codewars/Codeforces APIs, dataset and content licenses (system-design-primer CC BY 4.0 vs ByteByteGo and karanpratapsingh CC BY-NC-ND), the Kiroween rules and judging criteria, Amplify's Next.js support and App Runner's closure to new customers.
- Result: a 15-task plan with explicit cut order, saved as steering (`.kiro/steering/roadmap.md`) so any new chat can start a task.

### Steering
- `product.md`, `theme-and-ui.md`, `tech.md` (always), `bedrock-schema-rules.md` (fileMatch on `src/lib/llm/**`).
- Added later: `roadmap.md`, `kiro-workflow.md`, `dev-environment.md` (always), and `aws-and-deployment.md`, `research-and-licenses.md`, `kiroween-submission.md` (auto inclusion).
- Strategy: always-on files stay short and rule-like; reference material is auto-included only when relevant; hard-won gotchas (PowerShell, Next 16, Prisma 7, Amplify) are written down so they are not rediscovered.

### Specs
- `task-01-foundation-and-design-system`: requirements in EARS style (meters, focus, contrast, health endpoint, submission guards), then design and tasks recorded after delivery.

### Hooks (created with the `createHook` tool)
- `typecheck-on-save` and `prisma-validate-on-schema-save` (PostFileSave).
- `repo-guard-after-task` (PostTaskExec): checks `/.kiro` is tracked, LICENSE exists and personal fixtures stay ignored.
- `watch-ci-after-pr` (PostToolUse after `gh pr create`): watches GitHub Actions, then reads SonarQube Cloud findings for the PR and fixes them at the root cause, never by silencing rules. Run on PR #2 it found 5 issues in brand-new code (unpinned action, backtracking regex, await in a loop, log injection) and drove them to a clean quality gate.

### Custom agents
- `design-system`: scoped to the UI kit and tokens, loads steering, may run lint/typecheck/tests without asking.
- `aws-setup`: never uses root credentials, read-only AWS calls allowed, anything billable or IAM-related needs approval with the cost stated first.

### Sub-agents
- `introspect` answered Kiro questions from the official docs: custom agent file format, and how shell approval works in Kiro 1.x (`permissions.yaml`, deny > ask > allow).

### Property-based testing (fast-check)
- Contrast ratio is symmetric, within [1, 21], and 1 for identical colors.
- Candle HP is always an integer in [0, max] and monotonic; moon illumination stays in [0, 1] and is monotonic; hourglass fill stays in [0, 1].
- PBT found a bug in the test itself on the first run (a property returning `false` from an `expect` arrow) and the contrast test caught a real design flaw: the panel border color was 1.94:1 against a 3:1 target.

### What Kiro changed in the process
- The first CI run failed on GitHub (`LayoutProps` missing in a clean checkout). That led to testing from clean copies and to the CI-watch hook.
- SonarQube Cloud flagged 19 issues on PR #1; all were fixed one rule per commit, including a real accessibility improvement (native `<meter>` instead of `role="meter"`).
- Coverage went from 72% to about 94% lines with a gate that was verified to fail when coverage drops.
- Deployed to AWS Amplify from the CLI as a non-root IAM user, with a budget alarm created first.

### Not used yet (planned)
- MCP servers (browser screenshots for UI checks in Task 7/15), Kiro powers (AWS), Kiro CLI or Crew.

### Skills (added at the end of session 1)
- Moved the helper scripts into two workspace skills: `.kiro/skills/pr-checks` (CI watch and SonarQube Cloud report) and `.kiro/skills/submission-guard` (submission and privacy checks). Each has a `SKILL.md` that tells the agent when and how to use it.
- Checked against the Kiro docs first (via the `introspect` sub-agent): skills are the documented place for committed scripts; there is no `.kiro/scripts/` convention, and powers install globally rather than per project.
- Hooks now call `npm run` aliases instead of file paths, and both custom agents load the skills through `skill://` resources.
- Briefly moved the code out to a `tools/` folder after finding that SonarQube Cloud skips dot folders (it indexed 6 scripts on `main` and none under `.kiro`), then moved it back by the user's decision: Kiro tooling stays in skills, and ESLint, tests and the coverage gate cover it instead of Sonar. Recorded in `dev-environment.md`.

### Steering and spec practice (validated against the Kiro docs)
- Renamed `engineering-conventions.md` to `tech.md` and added `structure.md`, matching Kiro's default foundation steering files (`product.md`, `tech.md`, `structure.md`).
- Spec policy written into `kiro-workflow.md`: one feature spec per roadmap task, created in a Kiro spec session when the task starts (docs recommend multiple feature specs; up-front vs just-in-time is not documented). Requirements-first by default; design-first for Task 3 and Task 10; Quick Spec only for small work. Task 1's spec is an after-the-fact record, not a spec that guided the work.

### Deployment previews and CI naming (end of session 1)
- Turned on Amplify pull request previews from the CLI after checking AWS's public-repo guidance: the app keeps no IAM service role or compute role, and secrets must stay out of app-level environment variables. Previews needed the Amplify GitHub App (a manual console step), and an existing PR needed a close and reopen to get its first preview.
- Renamed the CI jobs to "Lint, test and build (Node 24)" and "Amplify compatibility (Node 22)" and updated branch protection in the same change, so PRs never wait on a check name that no longer exists.

## Session 2: core game loop (branch `feat/core-game-loop`)
- **Steering:** the roadmap, structure and tech files told the agent where rules, content and components go and which tasks to cut first.
- **Specs:** `.kiro/specs/task-03-14-core-game-loop` records requirements, design and tasks for the reduced core loop. It was written alongside delivery, not before it.
- **Property-based tests (fast-check):** scheduler (every topic once, days in range, heavier topics first), scout staircase, mastery, XP and level, streaks and date math, readiness, battle state machine, boss composition, topic weights.
- **Playwright power:** drove the Amplify PR preview end to end (summon, map, code duel, infinite-loop time limit) and took screenshots, because the sandbox cannot keep a dev server alive between commands.
- **Sub-agents, hooks, MCP:** not used this session.

## Session 3: art and sound (branch `feat/task-2-art`)
- **Skill:** new `art-pipeline` skill. `art:generate` calls Grok Imagine with a shared style template and a cost cap; `art:promote` resizes picks to WebP under per-kind budgets; `art:check` (in `npm run check`) enforces sizes, alt text, AI-art credit and CC0 sound licenses.
- **Steering:** `art-style.md` (fileMatch on art files) holds the style guide so every prompt and later edit uses the same look.
- **Research:** checked current xAI prices, rate limits and output terms before spending; recorded in `research-and-licenses.md`.
- **Curation:** the agent reviewed 78 candidates on contact sheets and picked 26 (for example rejecting a room icon whose rune read as a letter). Total spend $3.12, from xAI's reported costs.
- **Playwright power:** used to check the PR preview with the new art.

## Session 3b: UX improvements (PR #9)
- Resume upload became a real button (hidden native input, styled label, keyboard focus ring) and every clickable control got the pointer cursor (Tailwind 4 no longer sets it).
- Sound changed to always on at the user's request. The agent flagged the browser autoplay limit and the WCAG 1.4.2 trade-off, and recorded the decision in `theme-and-ui.md` and the roadmap.
## Session 3c: Task 2 spec gap closure
- **Spec + sub-agents:** ran the remaining tasks 12 to 16 of the task-02 spec through parallel spec-task-execution sub-agents. Added a fast-check round-trip test for the art manifest, set-coverage rules in art:check (minimum 26 images, required costumes, Archivist, boss door, backdrops), gallery and landing page tests, and contrast pairs for the Art placeholder.
- **Finding:** the gallery test exposed that images were not grouped by category and sound credits lacked licenses; fixed in GalleryClient.

## Session 3d: Owner follow-ups (Task 13)
- **Sub-agents:** spec-task-execution ran the Blind 75 license check (Apache-2.0, LeetCode text risk noted in research-and-licenses.md), the Bedrock model spike (about $0.11 spent against a $3 cap) and a read-only Judge0 on EC2 plan. The owner approved the plan before any AWS resource was created.
- **Skill:** new judge0-ops skill with start, stop and status scripts behind npm aliases.
- **Finding:** the spike showed Nova models reject outputConfig, so BedrockClient retries without it, and critiqueSchema was fixed to stop emitting unsupported JSON Schema keywords.
- **Owner steps done by sub-agents:** rotated the Judge0 token on the instance so its value never entered SSM command history, set JUDGE0_URL and JUDGE0_TOKEN in .env and as Amplify branch variables on main, fixed the Judge0 client (JS id 63, base64, wait=false polling) and checked it live, and created a least-privilege Amplify compute role for Nova Lite and Nova 2 Lite on main only.
- **Crew worker (judge0-in-app):** one work item wired Judge0 into the app through `POST /api/code/run` with a per-IP sliding-window limit and a browser Web Worker fallback, tested with mocked Judge0, a property test for the limiter and a component test for the fallback, then checked live with the `judge0-ops` skill.
## Session 4: haunted overhaul, Task 19 campaign planner (stream E, branch `feat/task-19-campaign-planner`)
- **Workflow streams:** the overhaul runs as four parallel Kiro workflow streams from one approved plan with an ownership map. This stream owned the `Campaign` type, the planner, the save format, `GameProvider` and the summoning circle.
- **Spec:** `.kiro/specs/task-19-campaign-planner` in Kiro's requirements-first format with a `.config.kiro`, so it opens in the spec UI: EARS requirements, a design with 13 numbered correctness properties, and tasks that cite them.
- **Property-based tests (fast-check):** planner (partition, budget, daily time, priority, days, more time keeps the top topics), migration and round trip, content sync, the lantern-oil ledger, a model-based test of the haunting rules, haunt levels and the review order, and a whole-campaign invariant over random play.
- **Finding:** writing the property "more daily time never drops a top-ranked topic" showed that the first fallback (plan the top-ranked topic alone when nothing fits) would break it: a little more time would swap that topic for a smaller one. The fallback became the shortest topic, which is what the greedy loop picks first once anything fits.
- **Migration fixture:** the version 1 save in `tests/fixtures/campaign/v1-save.json` was generated by running the pre-change code with `tsx`, so the migration tests load a real old save instead of a hand-written guess.
- **Steering:** Task 19 and the corrected "Current status" in `roadmap.md`, the new rule files in `structure.md`, and two gotchas in `dev-environment.md` (root-layout imports ship on every page; the save is versioned).
- **Hooks:** none created in this run (no `createHook` tool in the workflow step); the proposed ones are listed in the stream report.
