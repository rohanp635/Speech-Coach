import type { AnalysisResult } from "@/lib/analysis/schema";

const uncertainTimestampLabel = "Timestamp uncertain";

type TranscriptSegment = NonNullable<AnalysisResult["transcript_segments"]>[number];

type TimestampRange = {
  startSeconds: number;
  endSeconds: number;
};

const stopWords = new Set([
  "about",
  "after",
  "again",
  "been",
  "being",
  "could",
  "have",
  "into",
  "more",
  "that",
  "their",
  "them",
  "there",
  "these",
  "they",
  "this",
  "through",
  "tone",
  "varied",
  "with",
  "would",
]);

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

export function alignMomentToTranscriptSegments(
  timestamp: string,
  comment: string,
  transcriptSegments: TranscriptSegment[] = [],
) {
  const quotedPhraseAlignedSegments = findQuotedPhraseAlignedSegments(
    comment,
    transcriptSegments,
  );

  if (quotedPhraseAlignedSegments.length > 0) {
    return quotedPhraseAlignedSegments;
  }

  const timestampAlignedSegments = alignTimestampToTranscriptSegments(
    timestamp,
    transcriptSegments,
  );
  const bestContentAlignedSegment = findBestContentAlignedSegment(
    comment,
    transcriptSegments,
  );

  if (!bestContentAlignedSegment) {
    return timestampAlignedSegments;
  }

  const timestampAlignmentScore = scoreTranscriptSegmentsAgainstComment(
    comment,
    timestampAlignedSegments,
  );
  const contentAlignmentScore = scoreTranscriptSegmentsAgainstComment(comment, [
    bestContentAlignedSegment,
  ]);

  if (contentAlignmentScore > timestampAlignmentScore) {
    return [bestContentAlignedSegment];
  }

  return timestampAlignedSegments;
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

function findBestContentAlignedSegment(
  comment: string,
  transcriptSegments: TranscriptSegment[],
) {
  const commentTokens = tokenizeForAlignment(comment);

  if (commentTokens.length === 0) {
    return null;
  }

  let bestSegment: TranscriptSegment | null = null;
  let bestScore = 0;

  for (const segment of transcriptSegments) {
    const score = scoreTokenOverlap(commentTokens, tokenizeForAlignment(segment.text));

    if (score > bestScore) {
      bestSegment = segment;
      bestScore = score;
    }
  }

  return bestScore > 0 ? bestSegment : null;
}

function findQuotedPhraseAlignedSegments(
  comment: string,
  transcriptSegments: TranscriptSegment[],
) {
  const quotedPhrases = extractQuotedPhrases(comment);

  if (quotedPhrases.length === 0 || transcriptSegments.length === 0) {
    return [];
  }

  for (const quotedPhrase of quotedPhrases) {
    const normalizedQuotedPhrase = normalizeAlignmentText(quotedPhrase);

    if (!normalizedQuotedPhrase) {
      continue;
    }

    for (let windowSize = 1; windowSize <= 3; windowSize += 1) {
      for (
        let startIndex = 0;
        startIndex <= transcriptSegments.length - windowSize;
        startIndex += 1
      ) {
        const windowSegments = transcriptSegments.slice(
          startIndex,
          startIndex + windowSize,
        );
        const normalizedWindowText = normalizeAlignmentText(
          windowSegments.map((segment) => segment.text).join(" "),
        );

        if (normalizedWindowText.includes(normalizedQuotedPhrase)) {
          return windowSegments;
        }
      }
    }
  }

  return [];
}

function scoreTranscriptSegmentsAgainstComment(
  comment: string,
  transcriptSegments: TranscriptSegment[],
) {
  if (transcriptSegments.length === 0) {
    return 0;
  }

  const commentTokens = tokenizeForAlignment(comment);

  if (commentTokens.length === 0) {
    return 0;
  }

  return transcriptSegments.reduce(
    (total, segment) =>
      total + scoreTokenOverlap(commentTokens, tokenizeForAlignment(segment.text)),
    0,
  );
}

function scoreTokenOverlap(commentTokens: string[], segmentTokens: string[]) {
  if (commentTokens.length === 0 || segmentTokens.length === 0) {
    return 0;
  }

  const segmentTokenSet = new Set(segmentTokens);

  return commentTokens.reduce(
    (score, token) => score + (segmentTokenSet.has(token) ? 1 : 0),
    0,
  );
}

function tokenizeForAlignment(text: string) {
  return normalizeAlignmentText(text)
    .split(" ")
    ?.map(normalizeAlignmentToken)
    .filter((token) => token.length >= 4 && !stopWords.has(token)) ?? [];
}

function normalizeAlignmentText(text: string) {
  return (
    text
      .toLowerCase()
      .match(/[a-z0-9']+/g)
      ?.join(" ")
      .trim() ?? ""
  );
}

function normalizeAlignmentToken(token: string) {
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

function extractQuotedPhrases(text: string) {
  return [...text.matchAll(/["“”]([^"“”]+)["“”]/g)].map((match) => match[1] ?? "");
}
