# LLMClient on Bedrock and model spike: tasks

> Roadmap task: LLMClient on Bedrock and model spike. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Partly built in the first pass (see task-03-14-core-game-loop). Open items need AWS access.

- [x] LLMClient interface, Bedrock adapter, Zod retry wrapper, token cap, critique route (mocked tests)
- [ ] Check model prices and request model access (needs AWS console)
- [ ] Create 10 to 15 graded sample fixtures (behavioral, system design, code review)
- [ ] Spike runner and report with the bulk and grading model choice
- [ ] Schema warm-up script
- [ ] App IAM role scoped to the chosen model ARNs (needs user approval)
- [ ] Dev page returning validated JSON from Bedrock
- [ ] Optional Grok adapter
