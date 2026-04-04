import type { AnalysisResult } from "@/lib/analysis/schema";

const uncertainTimestampLabel = "Timestamp uncertain";

export function sanitizeAnalysisTimestamps(
  analysis: AnalysisResult,
  maxDurationSeconds: number,
) {
  return {
    ...analysis,
    category_scores: Object.fromEntries(
      Object.entries(analysis.category_scores).map(([key, value]) => [
        key,
        {
          ...value,
          specific_moments: value.specific_moments.map((moment) => ({
            ...moment,
            timestamp: sanitizeTimestamp(moment.timestamp, maxDurationSeconds),
          })),
        },
      ]),
    ) as AnalysisResult["category_scores"],
    strongest_moments: analysis.strongest_moments.map((moment) => ({
      ...moment,
      timestamp: sanitizeTimestamp(moment.timestamp, maxDurationSeconds),
    })),
  };
}

export function sanitizeTimestamp(timestamp: string, maxDurationSeconds: number) {
  const parsed = parseTimestampRange(timestamp);

  if (!parsed) {
    return uncertainTimestampLabel;
  }

  if (parsed.start > maxDurationSeconds || parsed.end > maxDurationSeconds) {
    return uncertainTimestampLabel;
  }

  return timestamp;
}

function parseTimestampRange(value: string) {
  const normalized = value.trim();

  if (!normalized) {
    return null;
  }

  if (normalized.includes("-")) {
    const [rawStart, rawEnd] = normalized.split("-", 2);
    const start = parseSingleTimestamp(rawStart);
    const end = parseSingleTimestamp(rawEnd);

    if (start === null || end === null) {
      return null;
    }

    return {
      start,
      end,
    };
  }

  const point = parseSingleTimestamp(normalized);

  if (point === null) {
    return null;
  }

  return {
    start: point,
    end: point,
  };
}

function parseSingleTimestamp(value: string) {
  const parts = value.trim().split(":").map((part) => Number(part));

  if (parts.some((part) => Number.isNaN(part) || part < 0)) {
    return null;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return minutes * 60 + seconds;
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return hours * 3600 + minutes * 60 + seconds;
  }

  return null;
}
