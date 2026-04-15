import { describe, expect, it } from "vitest";
import { createMockAnalysis } from "@/lib/analysis/mock";
import { sanitizeAnalysisTimestamps } from "@/lib/analysis/timestamps";

describe("sanitizeAnalysisTimestamps", () => {
  it("attaches canonical aligned transcript segments for a valid overlap", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-1",
        startSeconds: 12,
        endSeconds: 20,
        text: "Opening setup line.",
      },
      {
        id: "seg-2",
        startSeconds: 21,
        endSeconds: 30,
        text: "Second line.",
      },
    ];
    analysis.category_scores.clarity.specific_moments[0]!.timestamp = "0:12-0:20";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.clarity.specific_moments[0]!.timestamp).toBe(
      "0:12-0:20",
    );
    expect(
      sanitized.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments,
    ).toEqual([analysis.transcript_segments[0]]);
  });

  it("removes stale aligned transcript segments when nothing overlaps", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-1",
        startSeconds: 40,
        endSeconds: 50,
        text: "Far away line.",
      },
    ];
    analysis.category_scores.clarity.specific_moments[0]!.timestamp = "0:12-0:20";
    analysis.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments = [
      {
        id: "seg-stale",
        startSeconds: 12,
        endSeconds: 20,
        text: "Stale excerpt.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(
      sanitized.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments,
    ).toBeUndefined();
  });

  it("treats malformed clock values as uncertain", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-1",
        startSeconds: 12,
        endSeconds: 20,
        text: "Opening setup line.",
      },
    ];
    analysis.category_scores.clarity.specific_moments[0]!.timestamp = "1:70";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.clarity.specific_moments[0]!.timestamp).toBe(
      "Timestamp uncertain",
    );
    expect(
      sanitized.category_scores.clarity.specific_moments[0]!.aligned_transcript_segments,
    ).toBeUndefined();
  });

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

  it("snaps a mismatched timestamp to the transcript-backed segment when the comment clearly matches earlier content", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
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
    ];
    analysis.category_scores.tone.specific_moments[0]!.timestamp = "1:50";
    analysis.category_scores.tone.specific_moments[0]!.comment =
      "Tone could have been varied more to emphasize the dangers of overthinking.";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.tone.specific_moments[0]!.timestamp).toBe(
      "1:22-1:26",
    );
    expect(
      sanitized.category_scores.tone.specific_moments[0]!.aligned_transcript_segments,
    ).toEqual([analysis.transcript_segments[0]]);
  });
});
