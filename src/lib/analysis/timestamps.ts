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
  const semanticAnchorTokens = extractSemanticAnchorTokens(comment);

  if (
    semanticAnchorTokens.length > 0 &&
    countSemanticAnchorOverlaps(semanticAnchorTokens, transcriptSegments) === 0
  ) {
    return false;
  }

  if (specificity.overlapScore >= 2 || specificityScore >= 2) {
    return specificity.hasEvaluativeSignal || specificity.hasDistinctiveAnchor;
  }

  if (specificity.hasDistinctiveAnchor && (specificity.overlapScore >= 1 || specificityScore >= 1)) {
    return true;
  }

  return specificity.hasEvaluativeSignal && specificity.overlapScore >= 1;
}

const semanticStopWords = new Set([
  "after",
  "around",
  "because",
  "before",
  "better",
  "clarity",
  "comment",
  "delivery",
  "detracting",
  "effective",
  "emotion",
  "emphasis",
  "energy",
  "expression",
  "expressions",
  "facial",
  "feel",
  "felt",
  "from",
  "good",
  "harm",
  "impact",
  "improve",
  "lack",
  "line",
  "long",
  "moment",
  "moments",
  "pace",
  "paced",
  "pacing",
  "part",
  "pause",
  "pauses",
  "point",
  "points",
  "posture",
  "section",
  "serious",
  "slower",
  "speed",
  "strong",
  "support",
  "theme",
  "this",
  "tone",
  "transition",
  "transitions",
  "volume",
  "weight",
]);

function extractSemanticAnchorTokens(text: string) {
  return (
    text
      .toLowerCase()
      .match(/[a-z0-9']+/g)
      ?.map(normalizeSemanticToken)
      .filter((token) => token.length >= 4 && !semanticStopWords.has(token)) ?? []
  );
}

function countSemanticAnchorOverlaps(
  anchorTokens: string[],
  transcriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
) {
  if (anchorTokens.length === 0 || transcriptSegments.length === 0) {
    return 0;
  }

  const transcriptTokens = new Set(
    transcriptSegments.flatMap((segment) => extractSemanticAnchorTokens(segment.text)),
  );

  return anchorTokens.reduce(
    (count, token) => count + (transcriptTokens.has(token) ? 1 : 0),
    0,
  );
}

function normalizeSemanticToken(token: string) {
  if (token.endsWith("ing") && token.length > 6) {
    return token.slice(0, -3);
  }

  if (token.endsWith("ed") && token.length > 5) {
    return token.slice(0, -2);
  }

  if (token.endsWith("s") && token.length > 4) {
    return token.slice(0, -1);
  }

  return token;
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
