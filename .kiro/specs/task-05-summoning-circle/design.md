# Summoning circle (campaign wizard): design

> Roadmap task: Summoning circle (campaign wizard). Workflow: requirements-first.
> Status: Built in the first pass. JD by URL and model-based JD extraction are open.

- Existing: `/summon`, invite parsing and validation in `src/lib/campaign`.
- New: `/api/jd/fetch` with an SSRF guard, a JD extraction schema through `LLMClient` with a keyword fallback.
