# Oratory Coach V1 Design

## Goal
Build a local-first web app where a user uploads a speech video and receives structured delivery feedback similar to an Original Oratory judge and coach.

## Scope
V1 focuses on a single-user workflow:
- upload one local speech video
- optionally provide event metadata and transcript text
- preprocess video/audio locally with `ffmpeg`
- send the extracted full audio file, transcript data, and lightweight vocal features to OpenAI for analysis
- validate the returned JSON against a strict schema
- render the results in a clean, readable interface

## Architecture
The app will be a single Next.js App Router project using TypeScript and Tailwind. Keeping UI and backend routes in one codebase minimizes setup complexity, keeps the local-first story simple, and reduces integration overhead while the product is still proving the core workflow.

The browser owns the upload form, progress state, and feedback rendering. The server owns file intake, validation, temporary storage, media preprocessing, transcript handling, prompt construction, OpenAI analysis, and JSON schema validation.

## Main Flow
1. User opens the upload page.
2. User selects a local video file and optional metadata.
3. The browser posts the file to a server route.
4. The server validates type and size, then writes the file to a temporary workspace.
5. The analysis route extracts mono audio with `ffmpeg`.
6. The route builds transcript input from either the user-provided transcript or automatic transcription from audio.
7. The route derives lightweight vocal-delivery features such as pitch range, loudness variation, speaking-rate estimates, and pause markers.
8. The route uploads the extracted audio file to OpenAI and sends prompts plus analysis context.
9. The route validates the model response with a strict schema before returning it.
10. The UI renders the structured feedback JSON in rubric sections.

## Modules
- `app/page.tsx`: upload form, loading/error/results states
- `app/api/upload/route.ts`: multipart validation and local temp-file storage
- `app/api/analyze/route.ts`: orchestration endpoint
- `src/lib/analysis/schema.ts`: shared output schema and types
- `src/lib/analysis/prompt.ts`: fixed system prompt and user prompt builder
- `src/lib/analysis/mock.ts`: sample fallback response used during milestone one
- `src/lib/media/ffmpeg.ts`: audio extraction helpers
- `src/lib/media/audio-features.ts`: lightweight vocal feature extraction
- `src/lib/transcript/input.ts`: transcript normalization and fallback selection
- `src/lib/openai/client.ts`: OpenAI client wrapper
- `src/lib/server/temp-files.ts`: temp workspace creation and cleanup

## Error Handling
- Reject unsupported file types and oversize uploads early.
- Return readable server errors for `ffmpeg`, transcript, and OpenAI failures.
- Clean up temporary files on both success and failure.
- If transcript confidence is low, prompts instruct the model to avoid exact quoted wording and refer to speech moments by function.

## Testing
V1 testing will focus on the most brittle contracts:
- schema validation
- analysis route success path with mocked OpenAI response
- analysis route failure path for invalid input
- prompt-building rules that prevent fabricated quote instructions

## Non-Goals For V1
- accounts, auth, persistence, or cloud storage
- advanced computer-vision scoring
- lab-grade acoustic scoring or emotion detection claims
- multi-video comparison or historical analysis dashboards
