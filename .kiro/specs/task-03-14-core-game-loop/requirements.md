# Core game loop: requirements

Written alongside delivery, not before it. It records what the reduced core loop (roadmap Tasks 3 to 14, trimmed for the Dec 4 deadline) must do.

## Requirement 1: Summon a campaign
**User story:** As a candidate, I want to enter my resume, interview details and job description, so that I get a plan for my interview.
1. WHEN the player pastes or uploads a PDF, DOCX, TXT or MD resume, THE SYSTEM SHALL extract its text in the browser and list the skills found as editable badges.
   - IF the file is over 5 MB, is a legacy .doc, does not match its extension, or contains no text, THEN THE SYSTEM SHALL explain why and suggest pasting the text.
2. WHEN the player pastes an invite email, THE SYSTEM SHALL fill company, date and interview type where it can recognise them.
3. THE SYSTEM SHALL require company, role and a date between today and one year ahead.
4. THE SYSTEM SHALL keep all entered data in the browser.

## Requirement 2: Plan and map
1. THE SYSTEM SHALL schedule every topic of the chosen interview type exactly once across the days left, heavier topics first.
2. THE SYSTEM SHALL weight topics up for job-description keywords and down for matching resume skills.
3. THE SYSTEM SHALL open only the first uncleared room and unlock the boss door when all rooms are cleared.
4. THE SYSTEM SHALL show days left (hourglass), readiness (moon), level and streak.

## Requirement 3: Topic loop
1. WHEN a quiz room opens, THE SYSTEM SHALL run an adaptive scout of five questions starting at level 2.
2. IF the scout is not perfect, THEN THE SYSTEM SHALL show the lore scrolls for the missed levels, otherwise it SHALL skip them.
3. WHEN a wrong answer is given in battle, THE SYSTEM SHALL snuff one candle and end the fight at zero candles.
4. THE SYSTEM SHALL clear a room when mastery reaches 70 after the mastery check.
5. THE SYSTEM SHALL store wrong answers for the review chamber.

## Requirement 4: Code, design and boss
1. THE SYSTEM SHALL run player code against visible and hidden tests in a Web Worker with a 2 second limit, and SHALL NOT reveal hidden test data.
2. THE SYSTEM SHALL grade each design stage against key points and show the primer attribution.
3. WHERE a model is configured, THE SYSTEM SHALL offer an AI critique and SHALL fall back to the rubric on any failure or cap.
4. THE SYSTEM SHALL compose the boss fight from all rooms, weighted by topic weight, and show a report with the weakest topics first.

## Out of scope for this spec
Art and sound, accounts, database, OCR for scanned PDFs, EC2 Judge0, Blind 75 dataset, model spike.
