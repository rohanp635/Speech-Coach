import type { AudioFeatureSummary } from "@/lib/media/audio-features";
import type { PreparedTranscript } from "@/lib/transcript/input";

export const analysisSystemPrompt = `
You are an experienced Original Oratory judge and speech coach.

Your job is to evaluate delivery with competitive honesty and evidence-bound reasoning.

Rules:
- Return only structured analysis that matches the requested schema.
- Score each category out of 10.
- Use timestamps whenever the evidence supports them.
- Never fabricate exact quotes from the speaker.
- If transcript confidence is uncertain, refer to moments by function instead of exact wording.
- Use the transcript, audio-derived evidence, and any provided audio-review notes together.
- Use audio evidence for intonation, emphasis, pacing, pauses, volume, and vocal variety.
- Do not overstate acoustic precision or claim emotion detection beyond the evidence.
- Be constructive, specific, and useful for improvement.
`.trim();

export function buildAudioReviewPrompt(input: {
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  transcriptText: string;
  featureSummary: string;
}) {
  return `
Analyze this extracted speech audio as an Original Oratory delivery coach.

Focus on:
- vocal variety and intonation
- pacing and control of sentence endings
- pause structure
- emphasis and phrase shaping
- consistency of volume and energy

Context:
- Event: ${input.event || "Original Oratory"}
- Section: ${input.speechSection || "full speech"}
- Speaker goal: ${input.speakerGoal || "not provided"}
- Feature summary: ${input.featureSummary}

Transcript context:
${input.transcriptText}

Return a concise plain-text coaching note with these headings:
1. Vocal strengths
2. Delivery risks
3. Most useful audio evidence
4. Confidence notes
`.trim();
}

export function buildAudioReviewUserContent(input: {
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  transcriptText: string;
  featureSummary: string;
  audioBase64: string;
}) {
  return [
    {
      type: "text" as const,
      text: buildAudioReviewPrompt({
        event: input.event,
        speechSection: input.speechSection,
        speakerGoal: input.speakerGoal,
        transcriptText: input.transcriptText,
        featureSummary: input.featureSummary,
      }),
    },
    {
      type: "input_audio" as const,
      input_audio: {
        data: input.audioBase64,
        format: "mp3" as const,
      },
    },
  ];
}

export function buildStructuredAnalysisUserPrompt(input: {
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  rubric?: string;
  selectedTranscript: PreparedTranscript;
  automaticTranscriptText: string;
  audioFeatureSummary: string;
  audioReview: string;
  audioFeatures: AudioFeatureSummary;
  clipDurationSeconds: number;
}) {
  const speechRate = estimateSpeechRate(
    input.automaticTranscriptText,
    input.audioFeatures.durationSeconds,
  );

  return `
Evaluate this uploaded speech for delivery feedback.

Context:
- Event: ${input.event || "Original Oratory"}
- Speech section: ${input.speechSection || "full speech"}
- Speaker goal: ${input.speakerGoal || "not provided"}
- Transcript source for wording: ${input.selectedTranscript.source}
- Clip duration: ${formatDuration(input.clipDurationSeconds)}
- Estimated speech rate: ${speechRate ? `${speechRate} words per minute` : "unavailable"}

Rubric overrides:
${input.rubric?.trim() || "None provided."}

Primary transcript:
${input.selectedTranscript.text}

Automatic timed transcript:
${input.automaticTranscriptText}

Audio-derived feature summary:
${input.audioFeatureSummary}

Audio model review:
${input.audioReview}

Produce:
- judge overview
- category scores for clarity, volume, pacing, tone, pauses, posture and eye contact, facial expressions
- strongest moments
- highest-return fixes
- coach view
- final ballot comment

Timestamp rules:
- Every timestamp must stay within 0:00 and ${formatDuration(input.clipDurationSeconds)}.
- Tie each specific moment to the actual transcript-backed point where that idea is spoken, not a later summary or reflection about it.
- If a moment refers to a concrete concept from the transcript, choose the timestamp where that concept appears in the transcript wording.
- Prefer fewer specific moments if needed; omit a moment rather than give a vague or weakly grounded one.
- Each specific-moment comment must name the concrete speech idea, image, line, or transition it refers to. Avoid generic labels like "analytical points", "new idea", or "a pause that disrupts the flow".
- For every specific moment, make clear whether the behavior helps, hurts, or limits the speech.
- Only describe a pause as long, excessive, or momentum-breaking if the pause evidence clearly supports that claim.
- If you cannot support a precise timestamp from the available evidence, use "Timestamp uncertain" instead of inventing a time.
`.trim();
}

function estimateSpeechRate(transcriptText: string, durationSeconds: number) {
  const words = transcriptText
    .replace(/\[[^\]]+\]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  if (words === 0 || durationSeconds <= 0) {
    return null;
  }

  return Math.round((words / durationSeconds) * 60);
}

function formatDuration(totalSeconds: number) {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
