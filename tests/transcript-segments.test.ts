import { describe, expect, it } from "vitest";
import { normalizeTranscriptSegments } from "@/lib/transcript/segments";

describe("normalizeTranscriptSegments", () => {
  it("converts transcription segments into canonical transcript segments", () => {
    const result = normalizeTranscriptSegments([
      { start: 12, end: 20, text: "Opening setup line." },
    ]);

    expect(result).toEqual([
      {
        id: "seg-1",
        startSeconds: 12,
        endSeconds: 20,
        text: "Opening setup line.",
      },
    ]);
  });

  it("drops whitespace-only transcription segments", () => {
    expect(
      normalizeTranscriptSegments([
        { start: 1, end: 2, text: "   " },
        { start: 3, end: 4, text: "\n\t  " },
      ]),
    ).toEqual([]);
  });
});
