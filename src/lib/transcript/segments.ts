export function normalizeTranscriptSegments(
  segments: Array<{ start: number; end: number; text: string }> = [],
) {
  return segments.map((segment, index) => ({
    id: `seg-${index + 1}`,
    startSeconds: segment.start,
    endSeconds: segment.end,
    text: segment.text.trim(),
  }));
}
