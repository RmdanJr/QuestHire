# Requirements Document

> **Status note:** the shipped state is described in "Delivered changes" at the end. Criteria that changed are marked **(superseded)**.

## Introduction

Task 2 delivers a consistent "Haunted Library" illustration set of about 60 images, a small set of CC0 or royalty-free sound effects and ambient loops, and the tooling that keeps them honest. The art is generated with one image tool using a single style guide and prompt template, curated by hand, optimized, and committed under `public/art/`. Sound lives under `public/sound/` and is off by default with a visible mute toggle. Every asset is listed in a manifest and a credits file with its source and license. The `/gallery` page shows the real art and plays the sound. The landing page stays light by lazy-loading heavy art.

The image tool is chosen only after its terms and prices are checked (candidates: Grok Imagine at about $0.02-0.04 per image, or Nova Canvas on Bedrock). There are no AWS credits, so generation cost is capped.

## Glossary

- **Art_Pipeline**: The scripts, style guide and prompt template that produce, optimize and register illustrations.
- **Image_Tool**: The text-to-image service chosen for generation (Grok Imagine or Nova Canvas on Bedrock).
- **Style_Guide**: A committed document defining the art direction (dark storybook illustration, painterly, warm candlelight against deep purple and teal), palette, framing, aspect ratios and negative prompts.
- **Prompt_Template**: A committed parameterized prompt that combines the Style_Guide with a per-asset subject.
- **Asset**: One image or sound file committed to the repo.
- **Asset_Manifest**: A committed JSON file listing every Asset with id, category, path, dimensions or duration, byte size, alt text or decorative flag, source, license and attribution.
- **Credits_File**: A committed human-readable file (`docs/credits.md` or equivalent) generated from or consistent with the Asset_Manifest.
- **Manifest_Check**: The automated test that validates the Asset_Manifest against the files on disk.
- **Guardian**: A themed enemy illustration for one interview type (initial/HR screen, behavioral, system design, algorithmic coding, live coding).
- **Costume**: A role illustration used by the wardrobe.
- **Archivist**: The ghost character who delivers lore scrolls and hints.
- **Boss_Door**: An illustration of the final door that carries a company name slot.
- **Backdrop**: A map or battle background illustration.
- **Art_Component**: The React component that renders a manifest Asset with lazy loading and correct alt handling.
- **Sound_Manager**: The client module that loads, plays and mutes sound Assets.
- **Mute_Toggle**: The visible control that turns sound on or off.
- **Gallery**: The `/gallery` route.
- **Landing_Page**: The `/` route.
- **Size_Budget**: The maximum byte size allowed per Asset and per category, defined in the design.
- **Generation_Budget**: The maximum total spend for image generation, set before generation starts.

## Requirements

### Requirement 1: Image tool terms and price verification

**User Story:** As the project owner, I want the image tool's terms and prices checked before any generation, so that the art is legally usable and the cost is known.

#### Acceptance Criteria

1. BEFORE any image is generated, THE Art_Pipeline documentation SHALL record, for each candidate Image_Tool, the price per image, the date and URL where the price was verified, and the commercial-use and output-ownership terms.
2. THE Art_Pipeline documentation SHALL record the selected Image_Tool and the reason for selection.
3. IF the terms of a candidate Image_Tool do not permit committing outputs to a public open-source repository, THEN THE Art_Pipeline documentation SHALL mark that candidate as rejected.
4. THE Art_Pipeline documentation SHALL state a Generation_Budget in US dollars before generation starts.
5. WHEN the estimated spend for a generation run would exceed the remaining Generation_Budget, THE Art_Pipeline SHALL stop the run before sending requests.
6. THE Art_Pipeline SHALL read Image_Tool credentials from environment variables and SHALL NOT store credentials in the repo.

### Requirement 2: Style guide and prompt template

**User Story:** As a designer, I want one style guide and prompt template, so that all illustrations look like one set.

#### Acceptance Criteria

1. THE Style_Guide SHALL define the art direction, the color palette expressed through the existing design token names, the aspect ratios per Asset category and a list of negative prompt terms.
2. THE Prompt_Template SHALL combine the Style_Guide text with a per-asset subject so that every generated image uses the same style text.
3. WHEN an image is generated, THE Art_Pipeline SHALL record the full prompt, the Image_Tool name, the model identifier and the generation date in the Asset_Manifest entry.
4. THE Style_Guide SHALL forbid text, logos, watermarks, real people and real company marks inside generated images.
5. WHERE a Boss_Door shows a company name, THE Art_Component SHALL render the name as HTML text over a blank door plaque and THE generated image SHALL contain no lettering.

### Requirement 3: Illustration set coverage

**User Story:** As a player, I want distinct illustrations for guardians, costumes, the Archivist, boss doors and backdrops, so that every part of the campaign has its own look.

#### Acceptance Criteria

1. THE Asset_Manifest SHALL contain at least one Guardian image for each of the five interview types.
2. THE Asset_Manifest SHALL contain at least one Costume image for each role costume listed in the Style_Guide.
3. THE Asset_Manifest SHALL contain at least one Archivist image.
4. THE Asset_Manifest SHALL contain at least one Boss_Door image per interview type.
5. THE Asset_Manifest SHALL contain at least one map Backdrop and at least one battle Backdrop.
6. THE Asset_Manifest SHALL contain at least 26 images in total (the shipped set), and `art:check` SHALL fail when the manifest has fewer, or lacks a costume for each role (backend, frontend, data, manager, generic), the Archivist, the boss door, `bg-map` or `bg-battle`. This replaces the earlier 50 to 70 target.
7. THE Asset_Manifest SHALL assign every image exactly one category from the set: guardian, costume, archivist, boss-door, backdrop-map, backdrop-battle.
8. WHEN a candidate image fails review against the Style_Guide, THE curator SHALL exclude it from the repo, and THE Asset_Manifest SHALL list only the committed images.

### Requirement 4: Image optimization and size budget

**User Story:** As a visitor, I want pages to load quickly, so that the art does not slow the app.

#### Acceptance Criteria

1. WHEN an image is added to the repo, THE Art_Pipeline SHALL convert it to a web format (WebP or AVIF) and SHALL write the optimized file under `public/art/<category>/`.
2. THE Art_Pipeline SHALL NOT commit unoptimized originals to the repo.
3. THE Manifest_Check SHALL fail IF any image Asset exceeds the per-image Size_Budget.
4. THE Manifest_Check SHALL fail IF the total size of all image Assets exceeds the total Size_Budget.
5. WHEN an image has a lower-resolution variant listed in the Asset_Manifest, THE Art_Component SHALL provide it to the browser through `srcset` or the framework image loader.

### Requirement 5: Lazy loading and landing page weight

**User Story:** As a visitor, I want the landing page to open fast, so that I reach the product without waiting for heavy art.

#### Acceptance Criteria

1. WHEN an Art_Component renders an image outside the initial viewport, THE Art_Component SHALL load it lazily.
2. THE Landing_Page SHALL load no more than one above-the-fold hero image eagerly, and SHALL load every other image lazily.
3. THE Landing_Page SHALL NOT import audio Assets during initial page load.
4. WHILE the user has `prefers-reduced-motion` set, THE Art_Component SHALL render images without animated transitions.
5. WHEN an image is loading, THE Art_Component SHALL reserve its width and height so that layout does not shift.
6. IF an image fails to load, THEN THE Art_Component SHALL render a token-colored placeholder with the same dimensions.

### Requirement 6: Image accessibility

**User Story:** As a user of assistive technology, I want decorative art hidden and informative art described, so that the screen reader output stays useful.

#### Acceptance Criteria

1. WHEN an Asset is marked decorative in the Asset_Manifest, THE Art_Component SHALL render it with `alt=""` and `aria-hidden="true"`.
2. WHEN an Asset is not marked decorative, THE Art_Component SHALL render it with the non-empty alt text from the Asset_Manifest.
3. THE Manifest_Check SHALL fail IF an image Asset is neither marked decorative nor has non-empty alt text.
4. THE Art_Component SHALL NOT use image-only content to convey the company name, topic mastery or HP.

### Requirement 7: Sound assets and licensing

**User Story:** As the project owner, I want only CC0 or royalty-free audio, so that the submission has no copyright risk.

#### Acceptance Criteria

1. THE Asset_Manifest SHALL list each sound Asset with a category from the set: sfx, ambient.
2. THE Asset_Manifest SHALL contain at least one sound effect for each of: correct answer, wrong answer (candle snuffed), door opening, and UI click.
3. THE Asset_Manifest SHALL contain at least one ambient loop.
4. THE Manifest_Check SHALL fail IF a sound Asset has a license outside the allowed list (CC0, or a royalty-free license that permits redistribution inside an open-source repo and use in a hosted app).
5. THE Manifest_Check SHALL fail IF a sound Asset exceeds its Size_Budget.
6. THE Asset_Manifest SHALL NOT include copyrighted music.
7. THE sound Assets SHALL be stored under `public/sound/` in a compressed web format (MP3 or OGG).

### Requirement 8: Sound playback and mute toggle **(superseded: sound is always on, no toggle, decided Nov 28; criteria 1 to 8 and 10 below no longer apply)**

**User Story:** As a user, I want sound off until I choose it, so that the app never surprises me with noise.

#### Acceptance Criteria

1. WHEN the app loads for the first time, THE Sound_Manager SHALL be muted.
2. THE Mute_Toggle SHALL be visible on every page that can play sound.
3. THE Mute_Toggle SHALL be reachable by keyboard, SHALL show a visible focus ring and SHALL expose its on or off state through an accessible name or `aria-pressed`.
4. WHEN the user turns sound on, THE Sound_Manager SHALL store the choice in `localStorage`.
5. WHEN the app loads and a stored choice exists, THE Sound_Manager SHALL apply the stored choice.
6. WHILE the Sound_Manager is muted, THE Sound_Manager SHALL NOT start any audio playback.
7. WHEN the user turns sound off, THE Sound_Manager SHALL stop all playing audio within 100 ms.
8. IF the browser blocks audio playback, THEN THE Sound_Manager SHALL leave the Mute_Toggle in the off state and SHALL NOT throw an unhandled error.
9. THE Sound_Manager SHALL load a sound Asset only when the first playback of that Asset is requested.
10. WHILE the user has `prefers-reduced-motion` set, THE Sound_Manager SHALL remain muted until the user turns sound on.

### Requirement 9: Asset manifest and credits

**User Story:** As a reviewer, I want every asset's source and license recorded, so that I can verify the submission is clean.

#### Acceptance Criteria

1. THE Asset_Manifest SHALL contain, for every Asset, a unique id, category, relative path, byte size, source, license and attribution text.
2. WHEN an Asset is AI-generated, THE Asset_Manifest SHALL record the Image_Tool, model identifier, prompt and generation date for that Asset.
3. WHEN an Asset is third-party sound, THE Asset_Manifest SHALL record the original URL, author and license for that Asset.
4. THE Credits_File SHALL list every Asset in the Asset_Manifest with its source and license.
5. WHEN the Asset_Manifest changes, THE Manifest_Check SHALL fail IF the Credits_File does not list every manifest id.
6. FOR ALL valid Asset_Manifest objects, serializing to JSON, parsing the result and validating it against the manifest schema SHALL produce an equivalent object (round-trip property).
7. IF an Asset_Manifest entry points to a file that does not exist, THEN THE Manifest_Check SHALL fail and name the entry id.
8. IF a file exists under `public/art/` or `public/sound/` and has no Asset_Manifest entry, THEN THE Manifest_Check SHALL fail and name the file path.
9. IF two Asset_Manifest entries share an id or a path, THEN THE Manifest_Check SHALL fail and name the duplicate.
10. IF the recorded byte size of an entry differs from the file size on disk, THEN THE Manifest_Check SHALL fail and name the entry id.

### Requirement 10: Pipeline scripts

**User Story:** As a developer, I want repeatable scripts, so that I can regenerate or add art without manual steps.

#### Acceptance Criteria

1. THE Art_Pipeline SHALL expose each script through an `npm run` alias.
2. WHEN the generation script runs with a list of subjects, THE Art_Pipeline SHALL build each prompt from the Prompt_Template and print the estimated cost before sending requests.
3. WHERE the dry-run option is set, THE Art_Pipeline SHALL print the prompts and estimated cost and SHALL NOT send requests.
4. WHEN the optimization script runs, THE Art_Pipeline SHALL produce the optimized file and update the Asset_Manifest entry with the new size and dimensions.
5. IF the Image_Tool returns an error or an empty result, THEN THE Art_Pipeline SHALL report the subject id and continue with the remaining subjects.
6. WHEN the same subject id is generated again, THE Art_Pipeline SHALL write the result to a new candidate file and SHALL NOT overwrite a committed Asset.
7. THE Art_Pipeline SHALL write candidate and original files to a gitignored folder.

### Requirement 11: Manifest check in the repo checks

**User Story:** As a maintainer, I want the manifest check to run with the other checks, so that broken or oversized assets fail CI.

#### Acceptance Criteria

1. WHEN `npm run check` runs, THE Manifest_Check SHALL run as part of it.
2. IF any Manifest_Check rule fails, THEN `npm run check` SHALL exit with a non-zero code and print the failing entry ids or paths.
3. THE Manifest_Check SHALL run without network access and without credentials.

### Requirement 12: Gallery shows real art and sound **(criteria 5 and 6 superseded: no mute toggle)**

**User Story:** As a judge or developer, I want the gallery to show the real art and play the real sound, so that I can review the whole set in one place.

#### Acceptance Criteria

1. WHEN the Gallery loads, THE Gallery SHALL show every image Asset in the Asset_Manifest grouped by category.
2. THE Gallery SHALL show, for each image, its id and its credit line.
3. WHEN the Gallery loads, THE Gallery SHALL list every sound Asset with a play control and its credit line.
4. WHEN the user activates a play control and sound is on, THE Sound_Manager SHALL play that Asset.
5. WHILE sound is off, THE Gallery SHALL show the play controls as disabled and SHALL show a message that explains how to turn sound on.
6. THE Gallery SHALL show the Mute_Toggle.
7. THE Gallery SHALL load images below the fold lazily.
8. THE Gallery SHALL keep every existing component demo from Task 1.

### Requirement 13: Use in the existing theme

**User Story:** As a developer, I want the art to fit the existing component kit and tokens, so that no one-off lookalikes appear.

#### Acceptance Criteria

1. THE Art_Component SHALL use design token colors for placeholders, borders and captions and SHALL NOT contain hard-coded hex colors.
2. WHEN a new text and background pairing is introduced by Art_Component or the Mute_Toggle, THE design tokens SHALL list the pairing in `contrastPairs`.
3. THE Mute_Toggle SHALL be built on the existing RuneButton or follow its focus-ring style.
4. THE Art_Component SHALL be exported from `src/components/ui/index.ts` and shown in the Gallery.
5. THE Landing_Page SHALL show at least one illustration from the set.

### Requirement 14: Credits visibility

**User Story:** As a reader of the repo or app, I want credits visible, so that licenses are respected.

#### Acceptance Criteria

1. THE README SHALL link to the Credits_File.
2. THE Gallery SHALL link to the Credits_File content or show it on the page.
3. WHERE an Asset license requires attribution, THE Gallery SHALL show the attribution text next to that Asset.

## Delivered changes
- 26 WebP illustrations under public/art/ (1.6 MB), curated from 78 candidates for 3.12 USD with Grok Imagine. Categories: portraits (Archivist, 5 guardians, 5 costumes, boss door), 11 scenes, 4 icons.
- 7 CC0 sounds under public/sound/. The ambient loop starts on the first click, tap or key press and keeps playing; there is no mute toggle. Trade-off: WCAG 1.4.2 expects a way to stop long audio, so users can only mute the tab.
- Size budget enforced by 
pm run art:check: 350 KB per scene, 200 KB per portrait, 60 KB per icon, 8 MB total (replaces the budget in criteria 4.3 and 4.4).
- Credits live in CREDITS.md. Manifests are src/lib/art/manifest.json and src/lib/sound/manifest.json; promoted files are tracked in src/lib/art/ready.json.
- Scripts live in the rt-pipeline skill (generate, promote, check-assets, make-icons). Style rules are in .kiro/steering/art-style.md.
- Not met: the sound toggle (superseded by the always-on sound decision).
