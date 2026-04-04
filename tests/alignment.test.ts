import { describe, expect, it } from "vitest";
import {
  alignTimestampToTranscriptSegments,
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
});
