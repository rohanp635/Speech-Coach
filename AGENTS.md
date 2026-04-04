# AGENTS.md

## Project goal
Build a local-first web app for analyzing uploaded speech videos and producing Original Oratory delivery feedback.

## Working rules
- Prefer simple, maintainable architecture over cleverness.
- Keep V1 narrow and functional.
- Do not add authentication unless explicitly requested.
- Do not add database dependencies unless explicitly requested.
- Prefer TypeScript everywhere.
- Use Next.js + React + Tailwind for frontend.
- Use ffmpeg for video/audio preprocessing.
- Keep LLM output schema strict and JSON-validated.
- Never rely on the model to invent timestamps or quotes.
- If transcript confidence is low, refer to moments by function rather than exact wording.
- Build the product incrementally and keep the app runnable after each milestone.

## Coding expectations
- Create small, focused modules.
- Add clear comments only where needed.
- Keep API contracts explicit.
- Validate all inputs and outputs.
- Add basic tests for critical routes and parsing logic.

## Product priorities
1. Reliable upload flow
2. Reliable preprocessing
3. Reliable structured feedback output
4. Clean readable UI
5. Fast iteration

## Do not do yet
- auth
- payments
- accounts
- cloud deployment
- advanced analytics dashboards
- tournament integrations