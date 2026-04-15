import { describe, expect, it } from "vitest";
import {
  alignTimestampToTranscriptSegments,
  alignMomentToTranscriptSegments,
  parseTimestampString,
} from "@/lib/analysis/alignment";

describe("alignTimestampToTranscriptSegments", () => {
  it("returns overlapping transcript segments for a valid timestamp range", () => {
    const result = alignTimestampToTranscriptSegments("0:12-0:20", [
      { id: "seg-1", startSeconds: 12, endSeconds: 20, text: "Opening line." },
      { id: "seg-2", startSeconds: 21, endSeconds: 30, text: "Second line." },
    ]);

    expect(result.map((segment) => segment.id)).toEqual(["seg-1"]);
  });

  it("returns no segments for an invalid timestamp", () => {
    const result = alignTimestampToTranscriptSegments("not a timestamp", [
      { id: "seg-1", startSeconds: 12, endSeconds: 20, text: "Opening line." },
    ]);

    expect(result).toEqual([]);
  });

  it("returns no segments for an uncertain timestamp", () => {
    const result = alignTimestampToTranscriptSegments("Timestamp uncertain", [
      { id: "seg-1", startSeconds: 12, endSeconds: 20, text: "Opening line." },
    ]);

    expect(result).toEqual([]);
  });

  it("rejects impossible clock values", () => {
    expect(parseTimestampString("1:70")).toBeNull();
    expect(parseTimestampString("1:61:00")).toBeNull();
    expect(parseTimestampString("1:10:60")).toBeNull();
  });

  it("can anchor a moment to an earlier transcript segment when the comment matches that content better", () => {
    const result = alignMomentToTranscriptSegments(
      "1:50",
      "Tone could have been varied more to emphasize the dangers of overthinking.",
      [
        {
          id: "seg-overthinking",
          startSeconds: 82,
          endSeconds: 86,
          text: "I kept spiraling into overthinking every tiny choice.",
        },
        {
          id: "seg-late",
          startSeconds: 110,
          endSeconds: 114,
          text: "That habit kept me quiet when I should have spoken up.",
        },
      ],
    );

    expect(result.map((segment) => segment.id)).toEqual(["seg-overthinking"]);
  });

  it("prioritizes an exact quoted phrase over a later repeated keyword", () => {
    const result = alignMomentToTranscriptSegments(
      "1:18",
      'Long pause after "except she didn\'t have a lawn!" causes a drop in energy.',
      [
        {
          id: "seg-except",
          startSeconds: 45,
          endSeconds: 47,
          text: "Except she didn't",
        },
        {
          id: "seg-lawn",
          startSeconds: 47,
          endSeconds: 49,
          text: "have a lawn!",
        },
        {
          id: "seg-late-lawn",
          startSeconds: 78,
          endSeconds: 82,
          text: "And later she mentioned the lawn again while talking about overthinking.",
        },
      ],
    );

    expect(result.map((segment) => segment.id)).toEqual(["seg-except", "seg-lawn"]);
  });
});
