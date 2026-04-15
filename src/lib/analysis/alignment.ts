import type { AnalysisResult } from "@/lib/analysis/schema";

const uncertainTimestampLabel = "Timestamp uncertain";

type TranscriptSegment = NonNullable<AnalysisResult["transcript_segments"]>[number];

export type TranscriptWordTiming = {
  startSeconds: number;
  endSeconds: number;
  text: string;
};

type TimestampRange = {
  startSeconds: number;
  endSeconds: number;
};

export type AlignedMomentEvidence = {
  preciseRange: TimestampRange | null;
  transcriptSegments: TranscriptSegment[];
  specificityScore: number;
  quotedPhraseMatched: boolean;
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
  return alignMomentToEvidence({
    timestamp,
    comment,
    transcriptSegments,
  }).transcriptSegments;
}

export function alignMomentToEvidence(input: {
  timestamp: string;
  comment: string;
  transcriptSegments?: TranscriptSegment[];
  transcriptWords?: TranscriptWordTiming[];
}) {
  const quotedWordMatch = findQuotedPhraseAlignedWordRange(
    input.comment,
    input.transcriptWords ?? [],
  );

  if (quotedWordMatch) {
    return {
      preciseRange: quotedWordMatch.preciseRange,
      transcriptSegments: findOverlappingTranscriptSegments(
        quotedWordMatch.preciseRange,
        input.transcriptSegments ?? [],
      ),
      specificityScore: quotedWordMatch.specificityScore,
      quotedPhraseMatched: true,
    } satisfies AlignedMomentEvidence;
  }

  const quotedPhraseAlignedSegments = findQuotedPhraseAlignedSegments(
    input.comment,
    input.transcriptSegments ?? [],
  );

  if (quotedPhraseAlignedSegments.length > 0) {
    return {
      preciseRange: {
        startSeconds: quotedPhraseAlignedSegments[0]!.startSeconds,
        endSeconds:
          quotedPhraseAlignedSegments[quotedPhraseAlignedSegments.length - 1]!
            .endSeconds,
      },
      transcriptSegments: quotedPhraseAlignedSegments,
      specificityScore: scoreTranscriptSegmentsAgainstComment(
        input.comment,
        quotedPhraseAlignedSegments,
      ),
      quotedPhraseMatched: true,
    } satisfies AlignedMomentEvidence;
  }

  const timestampAlignedSegments = alignTimestampToTranscriptSegments(
    input.timestamp,
    input.transcriptSegments ?? [],
  );
  const timestampRange = parseTimestampString(input.timestamp);
  const wordAlignedRange = findBestWordAlignedRange(
    input.comment,
    input.transcriptWords ?? [],
  );
  const bestContentAlignedSegment = findBestContentAlignedSegment(
    input.comment,
    input.transcriptSegments ?? [],
  );

  const timestampAlignmentScore = scoreTranscriptSegmentsAgainstComment(
    input.comment,
    timestampAlignedSegments,
  );
  const wordAlignmentScore = wordAlignedRange
    ? scoreWordRangeAgainstComment(input.comment, wordAlignedRange)
    : 0;

  if (wordAlignedRange && wordAlignmentScore > timestampAlignmentScore) {
    return {
      preciseRange: wordAlignedRange.preciseRange,
      transcriptSegments: findOverlappingTranscriptSegments(
        wordAlignedRange.preciseRange,
        input.transcriptSegments ?? [],
      ),
      specificityScore: wordAlignmentScore,
      quotedPhraseMatched: false,
    } satisfies AlignedMomentEvidence;
  }

  if (!bestContentAlignedSegment) {
    return {
      preciseRange: timestampRange,
      transcriptSegments: timestampAlignedSegments,
      specificityScore: timestampAlignmentScore,
      quotedPhraseMatched: false,
    } satisfies AlignedMomentEvidence;
  }

  const contentAlignmentScore = scoreTranscriptSegmentsAgainstComment(input.comment, [
    bestContentAlignedSegment,
  ]);

  if (contentAlignmentScore > timestampAlignmentScore) {
    return {
      preciseRange: {
        startSeconds: bestContentAlignedSegment.startSeconds,
        endSeconds: bestContentAlignedSegment.endSeconds,
      },
      transcriptSegments: [bestContentAlignedSegment],
      specificityScore: contentAlignmentScore,
      quotedPhraseMatched: false,
    } satisfies AlignedMomentEvidence;
  }

  return {
    preciseRange: timestampRange,
    transcriptSegments: timestampAlignedSegments,
    specificityScore: timestampAlignmentScore,
    quotedPhraseMatched: false,
  } satisfies AlignedMomentEvidence;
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

function findQuotedPhraseAlignedWordRange(
  comment: string,
  transcriptWords: TranscriptWordTiming[],
) {
  const quotedPhrases = extractQuotedPhrases(comment);

  if (quotedPhrases.length === 0 || transcriptWords.length === 0) {
    return null;
  }

  const normalizedWords = transcriptWords.map((word) => normalizeAlignmentText(word.text));

  for (const quotedPhrase of quotedPhrases) {
    const normalizedPhraseWords = normalizeAlignmentText(quotedPhrase)
      .split(" ")
      .filter(Boolean);

    if (normalizedPhraseWords.length === 0) {
      continue;
    }

    for (let startIndex = 0; startIndex < normalizedWords.length; startIndex += 1) {
      let matchedWords = 0;

      for (
        let offset = 0;
        offset < normalizedPhraseWords.length && startIndex + offset < normalizedWords.length;
        offset += 1
      ) {
        if (normalizedWords[startIndex + offset] !== normalizedPhraseWords[offset]) {
          break;
        }

        matchedWords += 1;
      }

      if (matchedWords === normalizedPhraseWords.length) {
        const startWord = transcriptWords[startIndex]!;
        const endWord = transcriptWords[startIndex + matchedWords - 1]!;

        return {
          preciseRange: {
            startSeconds: startWord.startSeconds,
            endSeconds: endWord.endSeconds,
          },
          specificityScore: normalizedPhraseWords.length + 4,
        };
      }
    }
  }

  return null;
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

function findBestWordAlignedRange(
  comment: string,
  transcriptWords: TranscriptWordTiming[],
) {
  const commentTokens = tokenizeForAlignment(comment);

  if (commentTokens.length === 0 || transcriptWords.length === 0) {
    return null;
  }

  let bestRange: {
    preciseRange: TimestampRange;
    specificityScore: number;
  } | null = null;

  for (let startIndex = 0; startIndex < transcriptWords.length; startIndex += 1) {
    for (
      let endIndex = startIndex;
      endIndex < Math.min(transcriptWords.length, startIndex + 8);
      endIndex += 1
    ) {
      const windowWords = transcriptWords.slice(startIndex, endIndex + 1);
      const windowTokens = tokenizeForAlignment(windowWords.map((word) => word.text).join(" "));
      const specificityScore = scoreTokenOverlap(commentTokens, windowTokens);

      if (specificityScore === 0) {
        continue;
      }

      if (!bestRange || specificityScore > bestRange.specificityScore) {
        bestRange = {
          preciseRange: {
            startSeconds: windowWords[0]!.startSeconds,
            endSeconds: windowWords[windowWords.length - 1]!.endSeconds,
          },
          specificityScore,
        };
      }
    }
  }

  return bestRange;
}

function scoreWordRangeAgainstComment(
  comment: string,
  wordRange: {
    specificityScore: number;
  },
) {
  return wordRange.specificityScore;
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

export function scoreCommentSpecificity(
  comment: string,
  transcriptSegments: TranscriptSegment[] = [],
) {
  const overlapScore = scoreTranscriptSegmentsAgainstComment(comment, transcriptSegments);
  const commentTokens = tokenizeForAlignment(comment);
  const hasEvaluativeSignal = containsEvaluativeSignal(commentTokens);
  const hasDistinctiveAnchor = commentTokens.some((token) => token.length >= 8);

  return {
    overlapScore,
    hasEvaluativeSignal,
    hasDistinctiveAnchor,
  };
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

function containsEvaluativeSignal(tokens: string[]) {
  return tokens.some((token) =>
    [
      "effective",
      "engag",
      "clear",
      "strong",
      "help",
      "hurt",
      "limit",
      "weak",
      "flat",
      "drag",
      "rushed",
      "slow",
      "improve",
      "understate",
      "work",
      "land",
      "distract",
      "support",
      "good",
      "bad",
    ].includes(token),
  );
}
