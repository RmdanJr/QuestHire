# LLMClient on Bedrock and model spike: requirements

> Roadmap task: LLMClient on Bedrock and model spike. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Partly built in the first pass (see task-03-14-core-game-loop). Open items need AWS access.

## Requirements

1. THE SYSTEM SHALL route every model call through the `LLMClient` interface and SHALL NOT call a provider SDK from routes or components.
2. WHEN a model returns output, THE SYSTEM SHALL validate it with Zod and retry on failure up to a fixed limit.
3. WHEN a guest session reaches its token cap, THE SYSTEM SHALL stop calling the model and fall back to cached or rubric content.
4. THE SYSTEM SHALL use schemas that follow `bedrock-schema-rules.md` and a request timeout of at least 120 s.
5. WHEN the spike runs on 10 to 15 graded samples, THE SYSTEM SHALL record consistency, schema failures, latency, cost and image-input support per model and write the choice into a report.
6. THE SYSTEM SHALL run under an IAM role limited to the needed Bedrock actions on the chosen model ARNs.
