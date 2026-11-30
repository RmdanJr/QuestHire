# Requirements Document

> Roadmap task 19 (stream E of the haunted overhaul). Workflow: requirements-first.

## Introduction

Task 19 adds a campaign planner to QuestHire. Tasks 17 and 18 grow the content from 3 topics per interview type to many, so a plan can no longer hold every topic. The summoning circle gains one question, the daily practice time, and the planner picks the topics that fit the days left and that time, highest weight first. Every other topic stays available outside the plan, and the boss door opens once the planned rooms are cleared.

The task also changes the saved campaign. A storage migration keeps campaigns saved by the current version (version 1) working, and a content sync keeps saves playable when topics are added or removed. Two rules from the horror overhaul (Task 16, Part 1 extras) live here because they change the campaign: lantern oil, earned from solved problems and beaten missed questions and spent on extra boss candles, and haunted questions, the missed questions that keep haunting the player until they are beaten in the review chamber.

This task delivers the rules, the save format and the summoning circle question. The map and fight screens that show planned and available rooms, oil and haunted questions are wired in the integration pass after Tasks 16 to 19 land.

## Glossary

- **Game_Rules**: The pure functions in `src/lib/game/`.
- **Summoning_Circle**: The `/summon` wizard that creates a campaign.
- **Daily_Time**: The minutes a day the player can practise, chosen in the Summoning_Circle.
- **Practice_Days**: Whole days from today to the interview date, at least 1. Today counts; the interview day does not.
- **Budget**: Practice_Days multiplied by Daily_Time, in minutes.
- **Topic_Effort**: The estimated minutes to clear one topic's room.
- **Rank**: The order of topics by weight, highest first, with ties kept in content order.
- **Planner**: The Game_Rules function that builds the Plan.
- **Plan**: The days of the campaign with the topics planned for each day, in play order.
- **Planned_Topic**: A topic listed in the Plan.
- **Available_Topic**: A topic of the campaign's interview type that is not in the Plan. The player may play it in any order.
- **Boss_Door**: The final room, the mock of the real interview.
- **Save**: The campaign JSON in the browser's localStorage.
- **Save_Version**: The number in the Save that names its format. Version 1 is the format before this task; version 2 is the format this task introduces.
- **Content_Sync**: The step that lines a loaded Save up with the topics in the current content.
- **Lantern_Oil**: A per-campaign currency.
- **Reward_Source**: One thing that pays Lantern_Oil: the first solve of a problem, or the first exorcism of a question.
- **Boss_Candle**: An extra candle (hit point) bought with Lantern_Oil for the next boss fight.
- **Haunted_Question**: A question the player answered wrong and has not yet beaten in the Review_Chamber.
- **Haunt_Level**: How strongly a Haunted_Question haunts: 1 faint, 2 restless, 3 vengeful.
- **Review_Chamber**: The `/campaign/review` room that replays Haunted_Questions.
- **Game_Provider**: The React provider that loads and saves the campaign.

## Requirements

### Requirement 1: Daily practice time

**User Story:** As a player, I want to say how long I can practise each day, so that the plan fits my real schedule.

#### Acceptance Criteria

1. THE Summoning_Circle SHALL ask for the Daily_Time with the choices 15, 30, 45, 60, 90 and 120 minutes, preselecting 30 minutes.
2. THE Summoning_Circle SHALL show the Daily_Time question as a labelled native select that is reachable by keyboard.
3. WHEN the player reaches the review step, THE Summoning_Circle SHALL show the chosen Daily_Time, how many rooms the Plan holds and how many stay available outside it.
4. WHEN the player summons the campaign, THE Game_Rules SHALL store the Daily_Time in the campaign.
5. IF the Daily_Time given to the Game_Rules is missing, not a finite number or below 1, THEN THE Game_Rules SHALL use 30 minutes.

### Requirement 2: Topic effort

**User Story:** As a content author, I want each topic to carry an effort estimate, so that the planner knows how long a room takes.

#### Acceptance Criteria

1. WHERE a topic sets its own minutes, THE Planner SHALL use that value, rounded to whole minutes, as its Topic_Effort.
2. WHERE a topic has no valid minutes (missing, not finite or below 1), THE Planner SHALL use the default for its kind: 15 minutes for quiz, 30 for code, 40 for design and 20 for any other kind.

### Requirement 3: Choosing the planned topics

**User Story:** As a player with limited time, I want the plan to hold the most important topics that fit, so that I spend my time where the job description points.

#### Acceptance Criteria

1. THE Planner SHALL consider topics in Rank order.
2. WHEN a topic's Topic_Effort fits in the Budget left after the topics already planned, THE Planner SHALL add it to the Plan.
3. WHEN a topic's Topic_Effort does not fit in the Budget left, THE Planner SHALL leave it as an Available_Topic and SHALL go on with the next topic in Rank order.
4. IF no topic fits the Budget, THEN THE Planner SHALL plan the topic with the smallest Topic_Effort alone, the first in Rank order on a tie, so that there is always a room to play.
5. THE Planner SHALL put every topic of the campaign either in the Plan or among the Available_Topics, never both, and SHALL list each Planned_Topic once.
6. THE Planner SHALL accept any number of topics and SHALL return an empty Plan when there are none.

### Requirement 4: Spreading the plan over the days

**User Story:** As a player, I want the planned rooms spread over the days I have, so that no day asks for more than my daily time.

#### Acceptance Criteria

1. THE Planner SHALL keep the Planned_Topics in Rank order and SHALL give each one a day from 1 to Practice_Days, never going backwards.
2. THE Planner SHALL place each Planned_Topic on the day its work starts when the planned minutes are spread evenly over the Practice_Days.
3. WHILE the planned minutes fit the Budget, THE Plan SHALL let a player who practises at most Daily_Time minutes a day, in plan order and never starting a topic before its day, finish every Planned_Topic by the end of the last Practice_Day.
4. THE Plan SHALL list only days that have topics, in ascending order.

### Requirement 5: Planned rooms, available rooms and the boss door

**User Story:** As a player, I want to follow my plan to the boss and still practise anything else, so that the plan guides me without locking content away.

#### Acceptance Criteria

1. THE campaign SHALL keep progress for every topic of its interview type, planned or available.
2. THE Game_Rules SHALL open only the first uncleared Planned_Topic and SHALL keep later uncleared Planned_Topics locked.
3. THE Game_Rules SHALL mark every uncleared Available_Topic as available, so the player can play it in any order.
4. WHEN the Plan holds at least one topic and every Planned_Topic is cleared, THE Game_Rules SHALL unlock the Boss_Door, whatever the state of the Available_Topics.
5. IF the Plan holds no topic, THEN THE Game_Rules SHALL keep the Boss_Door sealed.
6. THE Game_Rules SHALL draw the boss questions from the Planned_Topics.
7. THE Game_Rules SHALL compute campaign readiness from the Planned_Topics, and from all topics when the Plan is empty.

### Requirement 6: Save format and migration

**User Story:** As a returning player, I want my saved campaign to keep working after the update, so that I do not lose my progress.

#### Acceptance Criteria

1. THE Save SHALL carry Save_Version 2.
2. WHEN the Game_Provider loads a Save without a Save_Version, THE Game_Rules SHALL read it as version 1 and migrate it: every version 1 field and the saved Plan SHALL stay as they were, the Daily_Time SHALL be 30 minutes, Lantern_Oil and Boss_Candles SHALL start at 0 with no Reward_Source paid, and each missed question SHALL become a Haunted_Question missed once, dated the last practice day or, without one, the creation day.
3. THE Save SHALL keep the localStorage key `questhire.campaign.v1`, so that a build from before this task can still read a version 2 Save.
4. IF the Save is not valid JSON, has an unknown Save_Version or does not match the shape of its version, THEN THE Game_Rules SHALL treat it as no Save and SHALL NOT throw.
5. WHEN a version 2 campaign is saved and loaded again, THE Game_Rules SHALL return an equal campaign.
6. WHEN the Game_Provider loads a Save from before rooms tracked seen questions, THE Game_Rules SHALL load it with empty seen lists.

### Requirement 7: Content sync

**User Story:** As a returning player, I want my campaign to follow content changes, so that new topics appear and a removed topic never leaves a room I cannot clear.

#### Acceptance Criteria

1. WHEN the Game_Provider loads a Save, THE Game_Rules SHALL add every topic of the campaign's interview type that the Save lacks as an Available_Topic with fresh progress and a weight from the job description and skills.
2. WHEN the Game_Provider loads a Save, THE Game_Rules SHALL remove topics the content no longer has from the campaign and from the Plan, and SHALL drop days left without topics.
3. IF removing topics leaves the Plan empty while the campaign still has topics, THEN THE Planner SHALL plan the remaining topics again from today with the campaign's Daily_Time.
4. WHEN the Save already matches the content, THE Game_Rules SHALL return the same campaign object.
5. THE Game_Provider SHALL load the content for the Content_Sync only when a Save exists, so that pages without a campaign do not download the content bank.
6. IF the content cannot be loaded, THEN THE Game_Provider SHALL use the Save as it is.

### Requirement 8: Lantern oil

**User Story:** As a player, I want to earn lantern oil by solving problems and beating my mistakes, so that I can buy extra candles for the boss.

#### Acceptance Criteria

1. WHEN the player solves a problem, THE Game_Rules SHALL pay Lantern_Oil by difficulty: 1 for easy, 2 for medium, 3 for hard.
2. WHEN the player beats a Haunted_Question in the Review_Chamber, THE Game_Rules SHALL pay 1 Lantern_Oil.
3. THE Game_Rules SHALL pay each Reward_Source at most once per campaign.
4. WHEN the player buys a Boss_Candle with at least 3 Lantern_Oil and fewer than 3 Boss_Candles, THE Game_Rules SHALL take 3 Lantern_Oil and add one Boss_Candle.
5. IF the player has less than 3 Lantern_Oil or already holds 3 Boss_Candles, THEN THE Game_Rules SHALL leave the campaign unchanged when the player tries to buy a Boss_Candle.
6. THE Game_Rules SHALL never let Lantern_Oil drop below 0.
7. THE Game_Rules SHALL start the boss fight with the base boss candles plus the Boss_Candles held.
8. WHEN a boss fight ends, won or lost, THE Game_Rules SHALL use up the Boss_Candles.

### Requirement 9: Haunted questions

**User Story:** As a player, I want the questions I miss to haunt me until I beat them, so that I review my mistakes before the interview.

#### Acceptance Criteria

1. WHEN the player answers a question wrong in a scout, battle, mastery check, boss fight or the Review_Chamber, THE Game_Rules SHALL make it a Haunted_Question dated the day of the miss or, when it already haunts, SHALL count one more miss.
2. THE Game_Rules SHALL keep a Haunted_Question until the player answers it right in the Review_Chamber, and a right answer anywhere else SHALL NOT lift the haunting.
3. THE Game_Rules SHALL set the Haunt_Level to 1 plus one level for each miss after the first and one level for every 2 days since the first miss, capped at 3.
4. THE Game_Rules SHALL order the Review_Chamber by the highest Haunt_Level first, then by the question missed earliest.
5. THE Game_Rules SHALL keep the campaign's missed list and its haunting records describing the same questions in the same order.
