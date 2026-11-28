# LLMClient on Bedrock and model spike: design

> Roadmap task: LLMClient on Bedrock and model spike. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Partly built in the first pass (see task-03-14-core-game-loop). Open items need AWS access.

- Existing: `src/lib/llm/` holds the interface, the Bedrock Converse adapter, the validate-and-retry wrapper and the token cap; `/api/llm/critique` is the only consumer.
- New: `scripts/` spike runner reading fixtures from `tests/fixtures/spike/`, a schema warm-up script, a dev page `/dev/llm`, and an optional Grok adapter behind the same interface.
- Report goes to `docs/model-spike.md` with cost per campaign.
