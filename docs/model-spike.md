# Task 3 model spike

Date: 2026-11-28. Region `us-east-1`, Bedrock Converse API, through the app's `LLMClient`, `BedrockClient` and `generateValidated` (`src/lib/llm`). Run with `npm run spike -- --runs 2` (script: `scripts/model-spike.ts`, logic and tests in `src/lib/llm/spike/`). Raw results stay in the gitignored `.local/`.

## Method

- 12 synthetic samples (`src/lib/llm/spike/samples.ts`): 4 behavioral (STAR), 4 system design (URL shortener), 4 code review (one vulnerable handler). Each kind has a good, a mediocre and two weak answers, including traps (buzzwords with no substance, style-only review, blaming a teammate).
- Expected score bands on a 0-10 scale: good 7-10, mediocre 4-6, weak 0-3.
- Each model grades every sample twice (24 grades). Temperature is fixed at 0.2 by the adapter.
- Output schema: `score`, `strengths`, `gaps`. Bounds are Zod refinements so the JSON Schema has no `minimum`/`maximum`/`maxLength` (`bedrock-schema-rules.md`). A unit test checks this.
- "Schema failure" means `generateValidated` gave up after 2 attempts because the reply was not valid JSON or failed Zod. API errors (throttling) are counted separately.

## Prices used (USD per million tokens, on-demand)

| Model | Input | Output | Source |
|---|---|---|---|
| Nova Micro | 0.035 | 0.14 | [CloudZero Bedrock pricing](https://www.cloudzero.com/blog/amazon-bedrock-pricing/) |
| Nova Lite | 0.06 | 0.24 | same |
| Nova 2 Lite | 0.30 | 2.50 | [AWS ML blog, Nova 2 Lite cost section](https://aws.amazon.com/blogs/machine-learning/object-detection-with-amazon-nova-2-lite/) |
| Nova Pro | 0.80 | 3.20 | CloudZero |
| Claude Haiku 4.5 | 1.00 | 5.00 | CloudZero, [metatext](https://metatext.io/llm/llmgateway-providers-aws-bedrock-claude-haiku-4-5) |

These come from secondary pages quoting the AWS price list; the AWS pricing page itself did not render in the fetch tool. Costs below are computed from the token counts Bedrock returned.

## Results

| Model | Schema failures | In expected band | Mean run-to-run spread (max) | Latency p50 / p95 | Mean tokens in / out | Cost per grade | Image input |
|---|---|---|---|---|---|---|---|
| Nova Micro | 0 of 24 | 23 of 24 (96%) | 0.25 (1) | 0.8 s / 1.3 s | 373 / 72 | $0.000023 | No (text only) |
| Nova Lite | 0 of 24 (1 retry) | 22 of 24 (92%) | 0.08 (1) | 1.0 s / 1.4 s | 374 / 79 | $0.000043 | Yes |
| Nova 2 Lite | 0 of 24 | 24 of 24 (100%) | 0.08 (1) | 1.3 s / 2.5 s | 395 / 131 | $0.000447 | Yes |
| Nova Pro | 0 of 24 | 24 of 24 (100%) | 0.33 (1) | 1.3 s / 1.9 s | 373 / 126 | $0.000700 | Yes |
| Claude Haiku 4.5 | 0 schema failures, 10 of 24 throttled (429) | 13 of 14 graded (93%) | 0.20 (1) | 2.3 s / 4.8 s | 545 / 146 | $0.000796 | Yes |

Image support is from vendor documentation and model cards (Nova Lite, Nova 2 Lite and Nova Pro accept images; Nova Micro is text only; Claude Haiku 4.5 accepts images). I did not send an image in this spike.

Misses: Nova Micro scored one mediocre code review 3. Nova Lite scored the mediocre code review 3 on both runs. Haiku scored the mediocre code review 2 in the earlier, partly throttled run (the miss in the 13 of 14 run is one grade, 1 point off). In the Nova misses the score was 1 point below the band. No model scored a weak answer above 3 or a good answer below 8.

Haiku note: the account accepted Haiku calls this time, but the default quota throttled about 40% of requests even with 6 s between calls (two attempts, a second run with `--delay 6000`). Its quality numbers cover only the calls that completed. It needs a quota increase before it can be a grading model.

## Findings that affect the app

1. **None of the Nova models accept `outputConfig` (native structured output).** The Converse call fails with "This model doesn't support the outputConfig field". Claude Haiku 4.5 accepts it. `BedrockClient` now retries once without `outputConfig`, puts the JSON Schema in the system prompt, remembers the choice for that model, and leaves validation to Zod. Covered in `src/lib/llm/llm.test.ts`.
2. **Models ignore "up to 4 items".** With a strict `max 4` refinement on `strengths` and `gaps`, 16 of 96 Nova grades (Micro 5, Lite 8, Nova 2 Lite 1, Pro 2) failed validation twice, always because a list had more than 4 entries. The JSON itself was valid. The spike schema now allows up to 8 items. In app code, truncate lists to the display limit after parsing instead of rejecting the reply.
3. **`critiqueSchema` in `src/lib/llm/schemas.ts` breaks the schema rules.** `z.number().int().min(0).max(10)` emits `minimum`/`maximum` in the JSON Schema, which Bedrock rejects for models that use native structured output (Haiku). Not changed here; use the refinement pattern from `spike/metrics.ts` when it is touched.

## Recommendation

- **Grading model: Nova 2 Lite** (`global.amazon.nova-2-lite-v1:0`). It was in band on all 24 grades, had no schema failures or retries, a spread of 0.08, a p95 of 2.5 s, and costs about $0.0004 per grade. Nova Pro scored the same in band but varied more between runs and costs 1.6x as much. Nova Micro was close (96%) at 5% of the price and is a fallback for low-stakes grading.
- **Bulk model (lessons, questions, JD and resume structuring): Nova Lite** (`us.amazon.nova-lite-v1:0`), already the default in `factory.ts`. It is the cheapest model with image input. This spike graded answers and did not test generation quality, so spot-check generated lessons and questions before relying on it; Nova 2 Lite is the upgrade if they are weak.
- **Claude Haiku 4.5:** skip for now. Comparable quality on the calls that completed, 2x slower, and about 2x the cost per grade of Nova 2 Lite, and quota is too low to use.
- Caveat: the samples are synthetic and clearly separated, so every model scored well. The spike shows no model is unusable. It does not separate the models on borderline answers. Re-check with real user answers once they exist.

## Estimated cost per campaign

Assumptions: 10 topics. Bulk generation 30 calls at about 1,500 input and 1,500 output tokens. Grading 60 short answers at the measured cost per grade.

| Part | Model | Cost |
|---|---|---|
| Bulk generation | Nova Lite | $0.014 |
| Grading | Nova 2 Lite | $0.027 |
| **Total** | | **about $0.04** |

If bulk generation moves to Nova 2 Lite it adds about $0.11. A campaign using Nova Pro for everything would cost about $0.22. Cached pre-generated questions reduce the bulk part further.

## Spend

| Run | Cost |
|---|---|
| Nova models, 2 runs each (first schema, strict list length) | $0.0337 |
| All five models, relaxed list length | $0.0544 |
| Haiku only, 6 s delay | $0.0191 |
| **Total** | **$0.107** (cap was USD 3) |

Spend is computed from returned token counts at the prices above, not from the AWS bill. Calls rejected for `outputConfig` or throttling were not charged.

## Addendum: Claude Haiku 4.5 quota (Nov 28, 2026)

Service Quotas in us-east-1 shows the account-level values below. Both requests-per-minute quotas are 10, against an AWS default of 10,000. Tokens per minute is 5,000,000 on both profiles.

| Quota | Code | Value |
|---|---|---|
| Cross-region requests per minute | L-CCA5DF70 | 10 |
| Global cross-region requests per minute | L-E5084BBA | 10 |
| Cross-region tokens per minute | L-58BE175A | 5,000,000 |
| Global cross-region tokens per minute | L-9A11C666 | 5,000,000 |

Both RPM quotas are marked adjustable, but `RequestServiceQuotaIncrease` rejects any value at or below 10,000 ("must be greater than the default quota value"). A modest raise (for example to 50) is therefore not possible through the API, and no request was filed. Lifting a new-account limit this way needs an AWS Support case. The recommendation does not change: grading stays on Nova 2 Lite and Haiku 4.5 stays skipped.
