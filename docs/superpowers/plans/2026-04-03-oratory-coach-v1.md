# Oratory Coach V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a runnable local-first Next.js app that uploads a speech video, preprocesses audio, analyzes it with OpenAI using a strict JSON schema, and renders structured delivery feedback.

**Architecture:** Use a single Next.js App Router app with small server-side modules for upload handling, `ffmpeg` preprocessing, transcript normalization, prompt construction, OpenAI integration, and schema validation. Ship the workflow incrementally so the app remains runnable after each milestone, starting with a mocked analysis path and then replacing it with real preprocessing and model-backed analysis.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Zod, Vitest, Testing Library, OpenAI Node SDK, `ffmpeg`

---

### Task 1: Scaffold the app shell

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `postcss.config.js`
- Create: `tailwind.config.ts`
- Create: `app/layout.tsx`
- Create: `app/page.tsx`
- Create: `app/globals.css`
- Create: `src/lib/utils.ts`

- [ ] Write the initial project files for a runnable Next.js + Tailwind baseline.
- [ ] Install dependencies and confirm `npm run lint` and `npm run test` have callable scripts.
- [ ] Start with a minimal landing page that can host the upload workflow.

### Task 2: Add the V1 schema and mock analysis flow

**Files:**
- Create: `src/lib/analysis/schema.ts`
- Create: `src/lib/analysis/mock.ts`
- Create: `app/api/upload/route.ts`
- Create: `app/api/analyze/route.ts`
- Create: `tests/analysis-schema.test.ts`

- [ ] Write a failing schema test for the required JSON shape.
- [ ] Implement the shared Zod schema and sample mocked response.
- [ ] Add upload and analyze routes that return valid mocked data.
- [ ] Verify the UI can submit a file and render the returned JSON.

### Task 3: Build the upload form and result renderer

**Files:**
- Modify: `app/page.tsx`
- Create: `src/components/upload-form.tsx`
- Create: `src/components/analysis-results.tsx`
- Create: `src/components/field.tsx`

- [ ] Build a multipart upload form with metadata, transcript input, file validation messaging, and loading state.
- [ ] Render judge overview, category scores, specific moments, strongest moments, highest-return fixes, coach view, and ballot comment.
- [ ] Keep the initial styling simple, readable, and mobile-safe.

### Task 4: Add server-side temp file handling and ffmpeg preprocessing

**Files:**
- Create: `src/lib/server/temp-files.ts`
- Create: `src/lib/media/ffmpeg.ts`
- Create: `src/lib/media/audio-features.ts`
- Create: `tests/ffmpeg-route.test.ts`
- Modify: `app/api/analyze/route.ts`

- [ ] Write a failing route-level test for preprocessing orchestration.
- [ ] Add temp workspace creation and cleanup.
- [ ] Extract normalized audio from the uploaded video with `ffmpeg`.
- [ ] Derive lightweight vocal-delivery summaries for prompt context.

### Task 5: Add transcript handling

**Files:**
- Create: `src/lib/transcript/input.ts`
- Modify: `src/components/upload-form.tsx`
- Modify: `app/api/analyze/route.ts`
- Create: `tests/transcript-input.test.ts`

- [ ] Write failing tests for transcript normalization and fallback selection.
- [ ] Accept optional transcript input from the UI.
- [ ] Normalize user transcript text and choose automatic transcription when no transcript is supplied.

### Task 6: Add OpenAI-backed analysis with schema validation

**Files:**
- Create: `src/lib/openai/client.ts`
- Create: `src/lib/analysis/prompt.ts`
- Modify: `app/api/analyze/route.ts`
- Create: `.env.example`
- Create: `tests/analyze-route.test.ts`

- [ ] Write a failing test around the analysis route returning validated JSON.
- [ ] Build the fixed system prompt and user prompt payload.
- [ ] Upload the extracted full audio file to OpenAI and include transcript plus audio-feature summaries in the request.
- [ ] Parse and validate the model output before returning it to the UI.

### Task 7: Documentation and sample artifacts

**Files:**
- Create: `README.md`
- Create: `sample-data/sample-analysis.json`
- Modify: `Spec.MD`

- [ ] Document setup, environment variables, architecture decisions, and the staged V1 workflow.
- [ ] Include a sample analysis JSON file and mention sample test video path support.
- [ ] Reconfirm the implementation matches the product spec wording.

### Task 8: Verification

**Files:**
- Modify as needed based on verification failures

- [ ] Run the test suite.
- [ ] Run lint.
- [ ] Run a production build.
- [ ] Report any remaining limitations clearly if an external dependency blocks full end-to-end analysis.
