# Problem bank and algorithmic encounter: requirements

> Roadmap task: Problem bank and algorithmic encounter. Workflow: requirements-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: 3 original problems exist. The Blind 75 dataset, Monaco and the full harness are open.

## Requirements

1. BEFORE seeding, THE SYSTEM documentation SHALL record the dataset license of `newfacade/LeetCodeDataset`. IF it does not allow use, THEN the task SHALL fall back to original problems.
2. THE seed script SHALL download the 75 problems at setup, SHALL NOT commit the data, and SHALL keep attribution and links.
3. THE SYSTEM SHALL provide Python and JavaScript harnesses that serialize ListNode and TreeNode, and SHALL drop problems it cannot harness.
4. THE SYSTEM SHALL edit code in Monaco and run it against visible and hidden tests without revealing hidden data.
5. WHEN a hidden test fails or a time limit is hit, THE SYSTEM SHALL show the verdict without leaking inputs.
