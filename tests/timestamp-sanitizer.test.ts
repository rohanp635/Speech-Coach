import { describe, expect, it } from "vitest";
import { createMockAnalysis } from "@/lib/analysis/mock";
import { sanitizeAnalysisTimestamps } from "@/lib/analysis/timestamps";

describe("sanitizeAnalysisTimestamps", () => {
  it("replaces category timestamps that exceed the clip duration", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.category_scores.clarity.specific_moments[0]!.timestamp = "14:10-14:22";
    analysis.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments = [
      {
        id: "seg-ghost",
        startSeconds: 14 * 60 + 10,
        endSeconds: 14 * 60 + 22,
        text: "Misleading excerpt.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.clarity.specific_moments[0]!.timestamp).toBe(
      "Timestamp uncertain",
    );
    expect(
      sanitized.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments,
    ).toBeUndefined();
  });

  it("replaces strongest-moment timestamps that exceed the clip duration", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.strongest_moments[0]!.timestamp = "20:01";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.strongest_moments[0]!.timestamp).toBe("Timestamp uncertain");
  });

  it("keeps valid timestamps unchanged", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.clarity.specific_moments[0]!.timestamp).toBe(
      "0:12-0:20",
    );
  });
});
