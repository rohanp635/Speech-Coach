# Product Spec: Speech Delivery Feedback Web App

## Product name
Oratory Coach

## Goal
Build a local-first web app where a user uploads a speech video and receives structured, high-quality delivery feedback similar to an Original Oratory judge and coach.

The app should analyze uploaded speech videos and return:
1. a judge-style overview,
2. category scores,
3. timestamped evidence-based feedback under each category,
4. strongest moments,
5. highest-return fixes,
6. a coach section with drills and improvement advice.

## Primary use case
A high school speech and debate student uploads a video of an Original Oratory speech or speech segment and receives actionable delivery feedback.

## Target users
- High school speech and debate students
- Speech coaches
- Students practicing Original Oratory, Informative, Extemp, or similar speech events

## Core UX
1. User opens the web app.
2. User uploads a video file.
3. User optionally enters:
   - event type
   - speech section (intro / full speech / outro)
   - speaker goal
   - optional transcript
   - optional rubric overrides
4. App processes the video.
5. App displays structured feedback with timestamps.
6. User can copy feedback or export it.

## V1 scope
### Must-have features
- Video upload UI
- Backend video processing pipeline
- Extract audio from uploaded video
- Generate or ingest timestamped transcript
- Run LLM analysis using a fixed rubric
- Return structured feedback in JSON
- Render results in a readable UI
- Show:
  - Original Oratory judge overview
  - Scores for:
    - Clarity
    - Volume
    - Pacing
    - Tone
    - Pauses
    - Posture and eye contact
    - Facial expressions
  - For each category:
    - score out of 10
    - why this score
    - specific timestamped moments
    - how to improve
  - strongest moments
  - highest-return fixes
  - coach view
  - ballot-style final comment

### Nice-to-have but not required for V1
- Save prior analyses
- Compare two videos side-by-side
- Export PDF report
- User accounts
- Coach notes
- Upload rubric presets for different events
- Multi-speaker support

## Non-goals for V1
- Real-time live analysis
- Team accounts
- Tournament tabroom integration
- Advanced computer vision posture scoring
- Mobile app
- Full ranking against other competitors
- Fully automatic exact line quoting from video without transcript confidence checks

## Functional requirements

### Upload and preprocessing
- Accept common video formats: mp4, mov, webm
- Show upload progress
- Reject files over configurable size limit
- Extract:
  - duration
  - audio track
  - optional frame samples / keyframes
- Derive lightweight vocal-delivery features from the audio when possible, including:
  - pitch contour / pitch range
  - loudness contour
  - speech rate by segment
  - pause spacing and pause length
  - energy variation
- Generate timestamped transcript if no transcript is supplied

### Analysis inputs
The analysis step should combine:
- full extracted audio file sent to the configured OpenAI GPT model for analysis
- transcript with timestamps
- pause/silence timing if available
- lightweight audio-derived vocal features if available
- basic video-derived observations if available
- user-provided metadata:
  - event
  - speech section
  - goal
  - rubric

### Analysis behavior
The model must:
- act as both judge and coach
- be evidence-bound
- use timestamps whenever possible
- avoid inventing exact quotes
- refer to lines by function if wording is uncertain
- be constructive but competitively honest
- prioritize the biggest improvement opportunities
- use audio evidence to support delivery judgments about intonation, emphasis, pacing, pauses, and vocal variety
- avoid claiming lab-grade acoustic precision or unsupported emotional-state detection

### Output schema
Return JSON in this shape:

{
  "judge_overview": "string",
  "category_scores": {
    "clarity": {
      "score": number,
      "why_this_score": "string",
      "specific_moments": [
        {"timestamp": "0:32-0:40", "comment": "string"}
      ],
      "how_to_improve": ["string"]
    },
    "volume": {},
    "pacing": {},
    "tone": {},
    "pauses": {},
    "posture_and_eye_contact": {},
    "facial_expressions": {}
  },
  "strongest_moments": [
    {"timestamp": "string", "comment": "string"}
  ],
  "highest_return_fixes": ["string", "string", "string"],
  "coach_view": {
    "natural_strengths": ["string"],
    "default_habits": ["string"],
    "main_limiters": ["string"],
    "drills": ["string"]
  },
  "ballot_comment": "string"
}

## Recommended stack
Frontend:
- Next.js
- React
- Tailwind CSS

Backend:
- Next.js API routes or a small Node/Express service

Media processing:
- ffmpeg for audio extraction and frame sampling

Speech analysis pipeline:
1. upload video
2. extract audio
3. send the full extracted audio file to the configured OpenAI GPT model as an analysis input
4. create transcript with timestamps
5. derive lightweight prosody / vocal-delivery features from audio
6. optionally detect pauses/silences
7. send structured prompt + transcript + metadata to LLM
8. validate JSON response
9. render in UI

## Prompting requirements
Use a fixed system prompt that tells the model to:
- evaluate like an Original Oratory judge and coach
- score each category out of 10
- justify scores with evidence
- use timestamps
- consider the full audio file as a primary source for vocal-delivery observations
- use transcript timestamps plus audio-derived features for vocal-delivery judgments when available
- avoid fabricated quotes
- note uncertainty when transcript/audio is unclear
- avoid overstating precision for intonation or emotion inference

Use a separate user prompt containing:
- event
- speech section
- speaker goal
- rubric
- transcript
- pause markers
- lightweight audio feature summaries
- optional video observations

## Quality bar
Feedback should sound:
- specific
- credible
- useful for competitive improvement
- not generic
- not overly flattering
- not robotic

## Performance requirements
- Initial V1 target: analysis returned in under 90 seconds for a short speech clip
- Graceful loading states
- Clear error messages for failed uploads or failed analysis

## Privacy / local-first requirements
- Files are processed locally or on the developer’s own machine/server
- Uploaded videos are not permanently stored unless explicitly enabled
- Transcript and analysis outputs can be deleted by the user

## Acceptance criteria
The app is complete when:
1. I can upload a speech video in the browser.
2. The app processes the file without manual intervention.
3. The app returns valid structured feedback in the required JSON shape.
4. The UI displays all rubric categories and timestamped comments.
5. The feedback clearly distinguishes strong moments, weak moments, and top fixes.
6. The app does not fabricate exact quotes when transcript confidence is low.
7. The results feel similar in specificity and usefulness to a real speech coach or judge.
8. Vocal-delivery feedback uses audio-derived evidence when available without overstating precision.
9. The analysis pipeline sends the full extracted audio file to the configured OpenAI GPT model as part of the evaluation input.

## Build order
1. Scaffold Next.js app
2. Create upload page
3. Add local file handling
4. Add ffmpeg-based preprocessing
5. Add transcript ingestion interface
6. Add LLM analysis route
7. Add JSON schema validation
8. Build feedback results page
9. Add error handling
10. Add polish and export features after core workflow works

## Deliverables
- Working local web app
- README with setup instructions
- .env.example
- sample test video path support
- one sample JSON response
- one test script for backend analysis route
