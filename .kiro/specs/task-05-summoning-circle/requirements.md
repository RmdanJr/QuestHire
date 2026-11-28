# Summoning circle (campaign wizard): requirements

> Roadmap task: Summoning circle (campaign wizard). Workflow: requirements-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Built in the first pass. JD by URL and model-based JD extraction are open.

## Requirements

1. THE SYSTEM SHALL collect type, company, role and date, with the date between today and one year ahead.
2. WHEN the player pastes an invite email, THE SYSTEM SHALL fill company, date and type where recognised.
3. WHEN the player pastes a job description, THE SYSTEM SHALL extract a structured summary of role, skills and keywords.
4. WHERE the player gives a job description URL, THE SYSTEM SHALL fetch and extract it, blocking private network addresses.
5. WHEN the campaign is created, THE SYSTEM SHALL reveal a gate with the countdown and SHALL respect reduced motion.
