# QuestHire: The Crypt of the Hiring Manager

Turn your interview invite into an adventure. QuestHire reads your resume and the job description, builds a time-boxed prep plan, and lets you fight through it in a haunted gothic library. The real interview is the final boss.

Built for the **Kiroween 2026 Costume Contest**. Every spooky element has a job:

| Element | Function |
|---|---|
| Candles | Hit points. Wrong answers snuff them out |
| Hourglass | Days left until the real interview |
| Moon | Readiness, from new moon to full |
| Runes | Topic mastery |
| The Archivist | Lore scrolls and hints |

## Status

The core game loop is playable end to end, in the browser, with no account and no AWS needed:

1. **Summoning circle** (`/summon`): upload a PDF, DOCX, TXT or MD resume, or paste it. The file is read in the browser and never uploaded, and skills become editable badges, paste an invite email, pick the interview type, date and company, and optionally paste the job description.
2. **Dungeon map** (`/campaign`): the plan spreads rooms over the days left, heavier topics first. Hourglass, readiness moon, level and streak sit on top.
3. **Rooms** (`/campaign/room`): Scout (adaptive placement), Lore scrolls for gaps, Battle (candles are hit points), Mastery check. Code and design rooms use a code duel and a staged design studio.
4. **Review chamber** (`/campaign/review`): missed questions wait for a second try.
5. **Final boss** (`/campaign/boss`): questions from every room, weighted by the job description, then a "what to improve" report.

All five interview types have content: screen, behavioral, system design, algorithmic coding and live coding. Progress is saved in the browser (`localStorage`).

Art and sound are in: 26 illustrations made with xAI Grok Imagine and curated for the game, plus CC0 sound effects and an ambient loop. Sound is always on: browsers only allow audio after the first click or key press, and the loop keeps playing in background tabs. See [CREDITS.md](CREDITS.md).

Not built yet: auth and a database, text recognition for scanned PDFs, the Bedrock model spike and IAM role (Task 3 needs AWS access), Judge0 on EC2 (Task 10), the Blind 75 dataset, and short-answer grading by a model. The `LLMClient`, Bedrock adapter and Judge0 client are written and tested but not wired to real infrastructure. See `.kiro/steering/roadmap.md`.

## Getting started

```bash
npm install
cp .env.example .env   # optional: add DATABASE_URL for a real database
npm run dev
```

Open http://localhost:3000. The component kit is at http://localhost:3000/gallery.

### Useful commands

| Command | What it does |
|---|---|
| `npm run check` | Typecheck, lint, tests, Prisma validate and the repo guard |
| `npm run test` | Vitest unit and property-based tests |
| `npm run build` | Generate the Prisma client and build for production |
| `npm run check:submission` | Confirms `/.kiro` is tracked, a LICENSE exists, and local fixtures stay ignored |

## Stack

Next.js (App Router, TypeScript), Tailwind, Framer Motion, Zod, unpdf (PDF) and mammoth (DOCX), Vitest and fast-check. Prisma + Postgres and the AWS Bedrock SDK are installed but optional.

## Accessibility

Contrast ratios for every text and UI color pair are tested (4.5:1 for text, 3:1 for UI). Components expose meters to assistive technology, respect `prefers-reduced-motion`, and have visible focus rings. This is not a WCAG compliance claim: that needs manual testing with assistive technologies.

## Built with Kiro

The `/.kiro` directory holds the steering files, hooks and specs used to build this project.

## Credits and licenses

Full credits for art, sound, content and fonts: [CREDITS.md](CREDITS.md).

- Code: MIT, see [LICENSE](LICENSE).
- Content sources:
  - The Design Studio scenarios (paste service, social timeline, web crawler) follow ideas from the [system-design-primer](https://github.com/donnemartin/system-design-primer) by Donne Martin, licensed CC BY 4.0. The wording and rubrics are our own adaptation. Attribution is shown in the app.
  - Interview questions, lore scrolls and the five coding problems are original to this project.
  - Planned: algorithm problems from the `newfacade/LeetCodeDataset` on Hugging Face, downloaded at setup and not committed to this repository. Not used yet.
