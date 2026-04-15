import type { AnalysisResult } from "@/lib/analysis/schema";
import { alignMomentToTranscriptSegments, parseTimestampString } from "@/lib/analysis/alignment";

const uncertainTimestampLabel = "Timestamp uncertain";

export function sanitizeAnalysisTimestamps(
  analysis: AnalysisResult,
  maxDurationSeconds: number,
) {
  const transcriptSegments = analysis.transcript_segments ?? [];

  return {
    ...analysis,
    category_scores: Object.fromEntries(
      Object.entries(analysis.category_scores).map(([key, value]) => [
        key,
        {
          ...value,
          specific_moments: value.specific_moments.map((moment) =>
            sanitizeTimestampedMoment(moment, transcriptSegments, maxDurationSeconds),
          ),
        },
      ]),
    ) as AnalysisResult["category_scores"],
    strongest_moments: analysis.strongest_moments.map((moment) =>
      sanitizeTimestampedMoment(moment, transcriptSegments, maxDurationSeconds),
    ),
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
  moment: T & { comment: string },
  transcriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
  maxDurationSeconds: number,
) {
  const timestamp = sanitizeTimestamp(moment.timestamp, maxDurationSeconds);

  if (timestamp === uncertainTimestampLabel) {
    const { aligned_transcript_segments: _alignedTranscriptSegments, ...rest } = moment;
    return {
      ...rest,
      timestamp,
    };
  }

  const alignedTranscriptSegments = alignMomentToTranscriptSegments(
    moment.timestamp,
    moment.comment,
    transcriptSegments,
  );

  if (alignedTranscriptSegments.length > 0) {
    return {
      ...moment,
      timestamp: formatAlignedTranscriptTimestamp(alignedTranscriptSegments),
      aligned_transcript_segments: alignedTranscriptSegments,
    };
  }

  const { aligned_transcript_segments: _alignedTranscriptSegments, ...rest } = moment;

  return {
    ...rest,
    timestamp,
  };
}

function formatAlignedTranscriptTimestamp(
  alignedTranscriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
) {
  const startSeconds = alignedTranscriptSegments[0]?.startSeconds ?? 0;
  const endSeconds =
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
