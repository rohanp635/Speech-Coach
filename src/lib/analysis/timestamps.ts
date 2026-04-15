import type { AnalysisResult } from "@/lib/analysis/schema";
import type { PauseSpan } from "@/lib/media/audio-features";
import {
  alignMomentToEvidence,
  parseTimestampString,
  scoreCommentSpecificity,
  type TranscriptWordTiming,
} from "@/lib/analysis/alignment";

const uncertainTimestampLabel = "Timestamp uncertain";

export function sanitizeAnalysisTimestamps(
  analysis: AnalysisResult,
  maxDurationSeconds: number,
  options?: {
    transcriptWords?: TranscriptWordTiming[];
    pauseSpans?: PauseSpan[];
  },
) {
  const transcriptSegments = analysis.transcript_segments ?? [];
  const transcriptWords = options?.transcriptWords ?? [];
  const pauseSpans = options?.pauseSpans ?? [];

  return {
    ...analysis,
    category_scores: Object.fromEntries(
      Object.entries(analysis.category_scores).map(([key, value]) => [
        key,
        {
          ...value,
          specific_moments: value.specific_moments.flatMap((moment) => {
            const sanitizedMoment = sanitizeTimestampedMoment(
              key as keyof AnalysisResult["category_scores"],
              moment,
              transcriptSegments,
              maxDurationSeconds,
              {
                transcriptWords,
                pauseSpans,
              },
            );

            return sanitizedMoment ? [sanitizedMoment] : [];
          }),
        },
      ]),
    ) as AnalysisResult["category_scores"],
    strongest_moments: analysis.strongest_moments.flatMap((moment) => {
      const sanitizedMoment = sanitizeTimestampedMoment(
        "tone",
        moment,
        transcriptSegments,
        maxDurationSeconds,
        {
          transcriptWords,
          pauseSpans,
        },
      );

      return sanitizedMoment ? [sanitizedMoment] : [];
    }),
  };
}

export function sanitizeTimestamp(timestamp: string, maxDurationSeconds: number) {
  const parsed = parseTimestampString(timestamp);

  if (!parsed) {
    return uncertainTimestampLabel;
  }

  if (
    parsed.startSeconds > maxDurationSeconds ||
    parsed.endSeconds > maxDurationSeconds
  ) {
    return uncertainTimestampLabel;
  }

  return timestamp;
}

function sanitizeTimestampedMoment<T extends { timestamp: string; aligned_transcript_segments?: AnalysisResult["transcript_segments"] }>(
  categoryKey: keyof AnalysisResult["category_scores"],
  moment: T & { comment: string },
  transcriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
  maxDurationSeconds: number,
  options: {
    transcriptWords: TranscriptWordTiming[];
    pauseSpans: PauseSpan[];
  },
) {
  const timestamp = sanitizeTimestamp(moment.timestamp, maxDurationSeconds);

  const alignedEvidence = alignMomentToEvidence({
    timestamp: moment.timestamp,
    comment: moment.comment,
    transcriptSegments,
    transcriptWords: options.transcriptWords,
  });

  if (transcriptSegments.length > 0 && alignedEvidence.transcriptSegments.length === 0) {
    return null;
  }

  if (categoryKey === "pauses" && !isPauseCommentSupported(alignedEvidence.preciseRange, options.pauseSpans, moment.comment)) {
    return null;
  }

  if (
    alignedEvidence.transcriptSegments.length > 0 &&
    !isStructurallyConsistent(moment.comment, alignedEvidence.preciseRange, maxDurationSeconds)
  ) {
    return null;
  }

  if (
    alignedEvidence.transcriptSegments.length > 0 &&
    !isMomentSpecificEnough(
      moment.comment,
      alignedEvidence.transcriptSegments,
      alignedEvidence.specificityScore,
      alignedEvidence.quotedPhraseMatched,
    )
  ) {
    return null;
  }

  if (alignedEvidence.transcriptSegments.length > 0) {
    return {
      ...moment,
      timestamp: formatAlignedTimestamp(
        alignedEvidence.preciseRange,
        alignedEvidence.transcriptSegments,
      ),
      aligned_transcript_segments: alignedEvidence.transcriptSegments,
    };
  }

  const { aligned_transcript_segments: _alignedTranscriptSegments, ...rest } = moment;

  if (timestamp === uncertainTimestampLabel) {
    return null;
  }

  return {
    ...rest,
    timestamp,
  };
}

function formatAlignedTimestamp(
  preciseRange: { startSeconds: number; endSeconds: number } | null,
  alignedTranscriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
) {
  const startSeconds =
    preciseRange?.startSeconds ?? alignedTranscriptSegments[0]?.startSeconds ?? 0;
  const endSeconds =
    preciseRange?.endSeconds ??
    alignedTranscriptSegments[alignedTranscriptSegments.length - 1]?.endSeconds ??
    startSeconds;

  return `${formatTimestampPart(startSeconds)}-${formatTimestampPart(endSeconds)}`;
}

function formatTimestampPart(totalSeconds: number) {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function isPauseCommentSupported(
  preciseRange: { startSeconds: number; endSeconds: number } | null,
  pauseSpans: PauseSpan[],
  comment: string,
) {
  if (!preciseRange || pauseSpans.length === 0) {
    return false;
  }

  const requiresLongPause = /long|overly|disrupt|drag/i.test(comment);
  const minimumDurationSeconds = requiresLongPause ? 0.6 : 0.4;

  return pauseSpans.some((pauseSpan) => {
    const distanceSeconds = Math.min(
      Math.abs(pauseSpan.startSeconds - preciseRange.startSeconds),
      Math.abs(pauseSpan.endSeconds - preciseRange.endSeconds),
    );

    return (
      pauseSpan.durationSeconds >= minimumDurationSeconds &&
      distanceSeconds <= 2
    );
  });
}

function isMomentSpecificEnough(
  comment: string,
  transcriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
  specificityScore: number,
  quotedPhraseMatched: boolean,
) {
  if (quotedPhraseMatched) {
    return true;
  }

  const specificity = scoreCommentSpecificity(comment, transcriptSegments);

  if (specificity.overlapScore >= 2 || specificityScore >= 2) {
    return specificity.hasEvaluativeSignal || specificity.hasDistinctiveAnchor;
  }

  if (specificity.hasDistinctiveAnchor && (specificity.overlapScore >= 1 || specificityScore >= 1)) {
    return true;
  }

  return specificity.hasEvaluativeSignal && specificity.overlapScore >= 1;
}

function isStructurallyConsistent(
  comment: string,
  preciseRange: { startSeconds: number; endSeconds: number } | null,
  maxDurationSeconds: number,
) {
  if (!preciseRange || maxDurationSeconds <= 0) {
    return true;
  }

  const normalizedComment = comment.toLowerCase();
  const startRatio = preciseRange.startSeconds / maxDurationSeconds;
  const endRatio = preciseRange.endSeconds / maxDurationSeconds;

  if (
    /\b(closing|conclusion|concluding|ending|final line|final thought|closing statement)\b/.test(
      normalizedComment,
    )
  ) {
    return startRatio >= 0.75 || endRatio >= 0.8;
  }

  if (/\b(opening|introduction|intro)\b/.test(normalizedComment)) {
    return endRatio <= 0.25;
  }

  return true;
}
