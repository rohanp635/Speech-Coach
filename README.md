# Oratory Coach

Local-first web app for analyzing uploaded speech videos and returning Original Oratory-style delivery feedback.

## What V1 does

- uploads one local speech video
- validates the file on a Next.js backend route
- stores the upload in a local temp workspace
- renders structured judge-style feedback in the UI
- runs a real preprocessing and OpenAI-backed analysis path when configured
- falls back to a schema-valid mock analysis when `OPENAI_API_KEY` is not set so the app remains runnable
- deletes temporary uploaded media after analysis succeeds or fails

## Stack

- Next.js App Router
- React + Tailwind CSS
- TypeScript
- Zod for strict schema validation
- Vitest + Testing Library
- `ffmpeg-static` for local media preprocessing
- OpenAI Node SDK

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env.local
```

3. Optional: add `OPENAI_API_KEY` to enable the live analysis pipeline.

4. Start the app:

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000).

## Verification

Run the checks used during development:

```bash
npm test
npm run lint
npm run build
```

## Architecture Notes

### Why one Next.js app

V1 keeps the frontend and backend together in a single Next.js project. That keeps the local-first workflow simple, reduces wiring overhead, and makes it easier to iterate on the upload contract and result UI together.

### Why the analysis is two-step in live mode

The live path uses:

1. OpenAI transcription for timed transcript data
2. local audio preprocessing and lightweight feature extraction
3. OpenAI audio review for delivery observations from the extracted audio
4. a structured final analysis pass that validates against the shared Zod schema

This split keeps the final UI contract strict while still giving the model access to the actual audio for vocal-delivery judgments.

### Why mock mode still exists

The product spec asked to keep the app runnable after each milestone. The mock path remains as a fallback for local UI and route development when an API key is not available. Set `ANALYSIS_MODE=live` if you want missing OpenAI credentials to fail loudly instead.

## Routes

- `POST /api/upload`: validates and stores the video locally
- `POST /api/analyze`: runs mock or live analysis and returns schema-validated feedback JSON

## Sample Data

- Sample response JSON: [sample-analysis.json](/Users/rohanpal/Documents/GitHub/Speech%20Coach/sample-data/sample-analysis.json)
- Sample video path support is available through the backend test script and the `SAMPLE_VIDEO_PATH` env var

## Backend Test Script

Run the analysis pipeline against a local video path:

```bash
npm run analysis:route -- "$SAMPLE_VIDEO_PATH"
```

Or pass a file path directly:

```bash
npm run analysis:route -- /absolute/path/to/speech.mp4
```

The script stores the upload locally, runs the same backend analysis module used by `/api/analyze`, prints the resulting JSON, and cleans up the temp upload directory.
