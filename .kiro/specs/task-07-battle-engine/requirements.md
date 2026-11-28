# Battle engine: requirements

> Roadmap task: Battle engine. Workflow: requirements-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Built in the first pass. Playwright e2e and accessibility checks are open.

## Requirements

1. WHEN a wrong answer is given, THE SYSTEM SHALL snuff one candle, and the fight SHALL end at zero candles.
2. THE SYSTEM SHALL award XP for correct answers and show guardian reactions.
3. WHERE a short answer is given, THE SYSTEM SHALL grade it by rubric or by LLM with feedback and fall back on failure.
4. THE SYSTEM SHALL use cached pre-generated questions and never repeat a question within a room.
