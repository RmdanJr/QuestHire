---
inclusion: auto
name: research-and-licenses
description: Vetted research for QuestHire - LLM providers and prices, code execution services, problem banks, system design sources and their licenses, hosting options. Use before choosing a provider, dataset or content source.
---

# Research findings and licenses (checked Nov 12, 2026)

Re-verify prices and availability before relying on them; they change.

## LLM providers
- **Amazon Bedrock (chosen).** Structured outputs via Converse `outputConfig.textFormat` or strict tool use; rules in `bedrock-schema-rules.md`. Catalog seen: Amazon Nova (Micro, Lite, Pro, Nova 2 Lite, Nova Canvas for images), Anthropic Claude (Haiku, Sonnet, Opus lines), DeepSeek (V3.2, V3.1, R1), Google Gemma 4, Cohere, AI21. Grok was not in the part of the list we read. Per-model prices were not retrieved; check the console. Availability is per region and needs a model access request. No built-in web search. Source: docs.aws.amazon.com/bedrock (structured-output, model-cards).
- **xAI Grok (optional adapter).** `grok-4.7` $2 in / $6 out per 1M tokens; `grok-4.3` $1.25 / $2.50 (cached input $0.20). JSON-schema structured outputs, OpenAI-compatible API, server-side Web Search tool, Batch API, Grok Imagine images: `grok-imagine-image` $0.02, `grok-imagine-image-2.0` $0.04 (1K, quality low) or $0.06 (2K); 6 requests per second; `cost_in_usd_ticks` in responses is 1e-10 USD (checked Nov 28, 2026 on docs.x.ai/developers/pricing). The Enterprise/API terms assign Output ownership to the customer and forbid passing Output off as human-made, so art is labelled AI-generated in `CREDITS.md`. The user's credits come from a Cursor subscription and may not apply to the API. Source: docs.x.ai.
- **Rough usage per fully played campaign:** about 160k input and 80k output tokens (estimate, not measured). About $0.40-$0.80 on Grok prices.
- Self-hosting an open model on a GPU was rejected (always-on GPU cost, extra operations).

## Code execution
- **Judge0 CE 1.13.1 (chosen, self-hosted).** GPLv3; we only call its API. Sandboxed, 60+ languages, multi-file programs, time/memory limits, webhooks. Believed to need cgroup v1 (verify on the AMI). Free RapidAPI tier exists; limits not confirmed.
- **Piston public API: not usable.** Closed to the public since Feb 15, 2026; keys are not granted for individual, portfolio or temporary projects.
- **HackerEarth API v4:** hosted execution only (5 s, 256 MB per run, free request cap); no problem bank.
- **Sphere Engine Problems:** hosted problems and judging with a widget; commercial, pricing not confirmed.

## Algorithm problem sources
- **`newfacade/LeetCodeDataset` (chosen).** Hugging Face, ~2.87k problems with statements, starter code, reference solutions and tests (`test`, `input_output`). Python-oriented; ~15 of the Blind 75 need ListNode/TreeNode serialization.
  - **License check (Nov 2026):** the dataset card metadata (`license: apache-2.0`, README.md at `huggingface.co/datasets/newfacade/LeetCodeDataset`, last modified 2025-05-29) declares Apache-2.0. Repo files: `LeetCodeDataset-train.jsonl`, `LeetCodeDataset-test.jsonl`, `README.md`. There is no separate LICENSE or NOTICE file, and the card has no attribution text, no terms of use and no statement about LeetCode's rights. Paper: arXiv 2504.14655; code: github.com/newfacade/LeetCodeDataset (not checked).
  - **What Apache-2.0 permits:** use, copy, modify and redistribute, including commercially. It requires a copy of the license and a notice of changes if we redistribute. Because we download at setup and never commit, we redistribute nothing from the repo.
  - **Limit of that license:** it covers only what the uploader owns. The problem statements are LeetCode's text, and the uploader cannot relicense them. The reference solutions and tests look like the dataset authors' own work (the `response` field is LLM-generated). LeetCode's Terms of Service restrict copying and redistributing its content, and the dataset card does not say it has permission. Treat statements as third-party content with unresolved rights.
  - **Attribution wording (use in UI, README and `CREDITS.md`):** "Algorithm problems are from LeetCode (leetcode.com), listed in the LeetCodeDataset by newfacade (Apache-2.0, huggingface.co/datasets/newfacade/LeetCodeDataset). Each problem links to its LeetCode page. QuestHire is not affiliated with LeetCode."
  - **Risks:** (1) LeetCode copyright and ToS on statements, mainly a takedown or ToS risk, low for a hackathon demo. (2) Showing statements publicly on a live site is closer to redistribution than keeping them local. (3) Premium problems may be in the full set; confirm all 75 Blind 75 slugs are free problems. (4) Dataset ships Python only, so JS/TS needs our own harness and the `test` field may not map cleanly.
  - **Recommendation:** usable as planned (seed script downloads at setup, nothing committed, attribution plus link-out to each LeetCode page), with a low but real content-rights risk. Show only the problem text needed per encounter. Keep a fallback in mind: if a takedown or a judge concern appears, switch to original problems that only reuse the Blind 75 topic list (titles are not copyrightable); the Task 11 reduced build already has 3 original problems. Do not commit the downloaded data or the dataset's statements to the repo or the Kiroween submission.
- LeetCode has no official API; progress reads go through an unofficial GraphQL endpoint and the ToS restricts automation. Not used.
- Codewars has an official API (`/api/v1/users/{user}/code-challenges/completed`); Codeforces has an official API (`user.status`, `problemset.problems`). Kept as possible future "link out" providers.

## System design sources
| Source | License | Usable? |
|---|---|---|
| `donnemartin/system-design-primer` | CC BY 4.0 | **Yes (chosen).** 8 problems: Pastebin/Bit.ly, Twitter timeline and search, web crawler, Mint.com, social network data structures, key-value store for a search engine, Amazon sales rank by category, scaling to millions of users on AWS. Attribute Donne Martin and note changes. Check each solution file for third-party diagrams. |
| `ByteByteGoHq/system-design-101` | CC BY-NC-ND 4.0 | No (no derivatives, non-commercial). Link only. |
| `karanpratapsingh/system-design` | CC BY-NC-ND 4.0 | No. |
| `ashishps1/awesome-system-design-resources` | GPLv3 | Nothing to copy (a list of links). |
| `ashishps1/awesome-low-level-design` | GPLv3 | Would force GPLv3 on the whole project. Not used. |
| `yangshun/tech-interview-handbook` | MIT | Only question titles, no solutions. |
| Paid courses (Grokking, ByteByteGo, Exponent, Educative) | Proprietary | No. |

## Hosting
- **AWS Amplify Hosting (chosen).** Docs list managed SSR for Next.js 12-15; Next 16 works for us but watch the 220 MB SSR output cap. Unsupported: edge API routes, on-demand ISR, Next.js streaming, `unstable_after`. Build image supports Node 16/18/20/22 only.
- AWS App Runner: closed to new customers since April 30, 2026; AWS points to Amazon ECS Express Mode.

## UI libraries planned
Monaco (`@monaco-editor/react`), Excalidraw (`@excalidraw/excalidraw`, MIT), `unpdf` for PDF text (worked on the user's resume). Sound: CC0/royalty-free only. Used: Kenney "Interface Sounds" and "50 RPG sound effects", and "Dungeon Ambience" by yd, all CC0 on OpenGameArt (kenney.nl itself blocks the sandbox).
