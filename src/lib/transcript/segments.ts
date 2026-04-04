export function normalizeTranscriptSegments(
  segments: Array<{ start: number; end: number; text: string }> = [],
) {
  return segments.flatMap((segment, index) => {
    const text = segment.text.trim();

    if (!text) {
      return [];
    }

    return [
      {
        id: `seg-${index + 1}`,
        startSeconds: segment.start,
        endSeconds: segment.end,
        text,
      },
    ];
  });
}
