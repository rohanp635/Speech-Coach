import type { AnalysisResult } from "@/lib/analysis/schema";

const uncertainTimestampLabel = "Timestamp uncertain";

type TranscriptSegment = NonNullable<AnalysisResult["transcript_segments"]>[number];

type TimestampRange = {
  startSeconds: number;
  endSeconds: number;
};

export function parseTimestampString(value: string) {
  const normalized = value.trim();

  if (!normalized || normalized.toLowerCase() === uncertainTimestampLabel.toLowerCase()) {
    return null;
  }

  if (normalized.includes("-")) {
    const [rawStart, rawEnd] = normalized.split("-", 2);
    const startSeconds = parseSingleTimestamp(rawStart);
    const endSeconds = parseSingleTimestamp(rawEnd);

    if (startSeconds === null || endSeconds === null || endSeconds < startSeconds) {
      return null;
    }

    return {
      startSeconds,
      endSeconds,
    };
  }

  const pointSeconds = parseSingleTimestamp(normalized);

  if (pointSeconds === null) {
    return null;
  }

  return {
    startSeconds: pointSeconds,
    endSeconds: pointSeconds,
  };
}

export function findOverlappingTranscriptSegments(
  timestampRange: TimestampRange,
  transcriptSegments: TranscriptSegment[] = [],
) {
  return transcriptSegments.filter(
    (segment) =>
      segment.startSeconds <= timestampRange.endSeconds &&
      segment.endSeconds >= timestampRange.startSeconds,
  );
}

export function alignTimestampToTranscriptSegments(
  timestamp: string,
  transcriptSegments: TranscriptSegment[] = [],
) {
  const parsedTimestamp = parseTimestampString(timestamp);

  if (!parsedTimestamp) {
    return [];
  }

  return findOverlappingTranscriptSegments(parsedTimestamp, transcriptSegments);
}

function parseSingleTimestamp(value: string) {
  const parts = value
    .trim()
    .split(":")
    .map((part) => Number(part));

  if (parts.some((part) => Number.isNaN(part) || part < 0)) {
    return null;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;

    if (seconds >= 60) {
      return null;
    }

    return minutes * 60 + seconds;
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;

    if (minutes >= 60 || seconds >= 60) {
      return null;
    }

    return hours * 3600 + minutes * 60 + seconds;
  }

  return null;
}
