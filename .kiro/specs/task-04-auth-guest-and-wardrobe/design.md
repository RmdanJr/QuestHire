# Auth, guest mode and the wardrobe: design

> Roadmap task: Auth, guest mode and the wardrobe. Workflow: requirements-first.
> Status: Resume parsing in the browser is built. Accounts, storage and the wardrobe UI are open.

- Existing: `src/lib/resume/` (unpdf, mammoth, skill extraction, 5 MB cap, signature check).
- New: Auth.js with a guest provider, Prisma models for user and campaign, an `UploadStore` interface with S3 and local implementations, and `src/components/wardrobe/`.
