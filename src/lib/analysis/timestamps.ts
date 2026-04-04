import type { AnalysisResult } from "@/lib/analysis/schema";
import { alignTimestampToTranscriptSegments, parseTimestampString } from "@/lib/analysis/alignment";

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
  moment: T,
  transcriptSegments: NonNullable<AnalysisResult["transcript_segments"]>,
  maxDurationSeconds: number,
) {
  const alignedTranscriptSegments = alignTimestampToTranscriptSegments(
    moment.timestamp,
    transcriptSegments,
  );
  const timestamp = sanitizeTimestamp(moment.timestamp, maxDurationSeconds);

  if (timestamp === uncertainTimestampLabel || alignedTranscriptSegments.length === 0) {
    const { aligned_transcript_segments: _alignedTranscriptSegments, ...rest } = moment;
    return {
      ...rest,
      timestamp,
    };
  }

  return {
    ...moment,
    timestamp,
    aligned_transcript_segments: alignedTranscriptSegments,
  };
}
