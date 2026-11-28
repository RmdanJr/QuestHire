# Gamification and progress: requirements

> Roadmap task: Gamification and progress. Workflow: requirements-first.
> Status: Built in the first pass.

## Requirements

1. THE SYSTEM SHALL compute XP and levels monotonically with no overflow.
2. THE SYSTEM SHALL track a daily streak with correct day boundaries in the player's timezone.
3. THE SYSTEM SHALL compute readiness as a JD-weighted mean of mastery with decay.
4. THE SYSTEM SHALL offer spaced review of missed questions.
