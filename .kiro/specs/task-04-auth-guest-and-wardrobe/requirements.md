# Auth, guest mode and the wardrobe: requirements

> Roadmap task: Auth, guest mode and the wardrobe. Workflow: requirements-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Resume parsing in the browser is built. Accounts, storage and the wardrobe UI are open.

## Requirements

1. WHEN a visitor chooses guest mode, THE SYSTEM SHALL start a session without registration.
2. WHEN a user registers or signs in, THE SYSTEM SHALL keep their campaigns across devices.
3. WHEN a resume is uploaded, THE SYSTEM SHALL validate type and size, store it in a private encrypted S3 bucket with a short lifecycle expiry and serve it only by presigned URL. In development it SHALL use local storage.
4. THE SYSTEM SHALL parse PDF, DOCX, TXT and MD files and list skills as editable stitched badges on the costume.
5. THE SYSTEM SHALL NOT commit any real resume (fixtures live in `.local/`).
