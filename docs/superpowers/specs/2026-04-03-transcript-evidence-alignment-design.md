# Transcript Evidence Alignment Design

## Goal
Add a transcript-first evidence model so the app:
- shows the transcript after analysis
- renders transcript segments with timestamps
- keeps displayed feedback timestamps aligned to real portions of the uploaded video

## Why This Change
The current analysis flow can return timestamp strings that are structurally valid but not fully trustworthy. For a coaching product, timestamps are only useful if they point to real moments in the clip. The transcript should become the source of truth for the visible timeline.

## Proposed Approach
Use a canonical set of timestamped transcript segments for each analyzed upload. After transcription, normalize the transcript into stable segment objects:

```ts
type TranscriptSegment = {
  id: string;
  startSeconds: number;
  endSeconds: number;
  text: string;
};
```

The analysis layer may still ask the model for timestamped moments, but the server will treat those as suggestions rather than final truth. Before returning results to the UI, the server will align each feedback moment to transcript segments and clamp or downgrade anything that cannot be matched confidently.

## Data Flow
1. Upload video
2. Extract audio
3. Transcribe audio into timestamped transcript segments
4. Normalize transcript into canonical segment objects
5. Run delivery analysis with explicit clip-duration constraints
6. Align model-produced feedback moments to transcript segments
7. Sanitize or downgrade untrustworthy timestamps
8. Return feedback plus transcript evidence to the UI

## UI Behavior
After analysis, the page should show:
- the full transcript as a timestamped transcript section
- transcript snippets beneath each specific feedback moment
- validated timestamps derived from aligned transcript ranges

Each feedback moment card should contain:
- the final display timestamp
- the coaching comment
- the transcript excerpt that corresponds to that moment

If a moment cannot be aligned confidently, the UI should show `Timestamp uncertain` and omit a misleading transcript excerpt.

## Server Responsibilities
- Normalize transcription output into stable transcript segments
- Carry clip duration through analysis and sanitization
- Align feedback moments to transcript segments before responding
- Replace impossible or unsupported timestamp ranges with `Timestamp uncertain`
- Keep the response shape explicit and deterministic

## Scope Boundary
This design does not require clickable timestamps yet. The data model should make that easy later, but the immediate requirement is accuracy first, interaction second.

## Error Handling
- If transcription returns plain text without usable segments, still display the transcript, but mark feedback timestamp alignment as uncertain.
- If model output references time outside the clip or outside transcript coverage, sanitize it before it reaches the UI.
- If transcript alignment fails for a specific moment, preserve the comment but avoid pretending the timing is precise.

## Testing
Add targeted coverage for:
- transcript normalization
- transcript-segment alignment
- out-of-range timestamp sanitization
- UI rendering of the full transcript section
- UI rendering of transcript snippets beneath feedback moments

## Result
The transcript becomes the timeline authority, and the feedback UI becomes grounded in real transcript ranges rather than raw model-proposed timestamps.
