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

  it("hides a moment when it cannot be backed by transcript evidence", () => {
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

    expect(sanitized.category_scores.clarity.specific_moments).toEqual([]);
  });

  it("recovers a malformed raw timestamp when the comment still maps cleanly to transcript evidence", () => {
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
      "0:12-0:20",
    );
  });

  it("hides category moments that exceed the clip duration instead of showing a misleading time", () => {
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

    expect(sanitized.category_scores.clarity.specific_moments).toEqual([]);
  });

  it("hides strongest moments whose timestamps exceed the clip duration and cannot be grounded", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.strongest_moments[0]!.timestamp = "20:01";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.strongest_moments).toEqual([]);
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

  it("snaps a quoted line to the exact earlier transcript segment instead of a later repeated keyword", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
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
    ];
    analysis.category_scores.pacing.specific_moments[0]!.timestamp = "1:18";
    analysis.category_scores.pacing.specific_moments[0]!.comment =
      'Long pause after "except she didn\'t have a lawn!" causes a drop in energy.';

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.pacing.specific_moments[0]!.timestamp).toBe(
      "0:45-0:49",
    );
    expect(
      sanitized.category_scores.pacing.specific_moments[0]!.aligned_transcript_segments,
    ).toEqual([analysis.transcript_segments[0], analysis.transcript_segments[1]]);
  });

  it("uses word timestamps to snap a comment about overthinking to the exact spoken moment", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-think-before-act",
        startSeconds: 70,
        endSeconds: 75,
        text: "We're always told to think before you act.",
      },
      {
        id: "seg-overthinking",
        startSeconds: 81,
        endSeconds: 87,
        text: "The problem arises when thinking becomes overthinking.",
      },
    ];
    analysis.category_scores.tone.specific_moments[0]!.timestamp = "1:10";
    analysis.category_scores.tone.specific_moments[0]!.comment =
      "A serious tone helps the warning about overthinking land with more weight.";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5, {
      transcriptWords: [
        { startSeconds: 82.1, endSeconds: 82.5, text: "overthinking" },
      ],
    });

    expect(sanitized.category_scores.tone.specific_moments[0]!.timestamp).toBe(
      "1:22-1:23",
    );
  });

  it("drops pause comments that are not supported by a real nearby pause", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.category_scores.pauses.specific_moments = [
      {
        timestamp: "1:40",
        comment: "A long pause before transitioning to a new idea hurts the momentum.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5, {
      pauseSpans: [
        {
          startSeconds: 45,
          endSeconds: 45.4,
          durationSeconds: 0.4,
        },
      ],
    });

    expect(sanitized.category_scores.pauses.specific_moments).toEqual([]);
  });

  it("hides a moment when the comment topic belongs to an earlier anecdote but the excerpt is from a later section", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-anecdote",
        startSeconds: 20,
        endSeconds: 26,
        text: "But one time, she bought something that finally seemed reasonable, a lawnmower.",
      },
      {
        id: "seg-late-analytic",
        startSeconds: 92,
        endSeconds: 98,
        text: "Or feel ashamed of our impulses, keeping us from pursuing what we want to do.",
      },
    ];
    analysis.category_scores.pacing.specific_moments = [
      {
        timestamp: "1:32-1:38",
        comment:
          "This part felt slower, detracting from the humor intended in the anecdote.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 150);

    expect(sanitized.category_scores.pacing.specific_moments).toEqual([]);
  });

  it("drops generic neutral comments that do not identify a speech-specific point or whether it helps or hurts", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-solution-preview",
        startSeconds: 90,
        endSeconds: 97,
        text: "Then, we'll see how this compulsion results in complicity with discrimination.",
      },
    ];
    analysis.category_scores.facial_expressions.specific_moments = [
      {
        timestamp: "1:30",
        comment: "A neutral expression when delivering analytical points.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.facial_expressions.specific_moments).toEqual([]);
  });

  it("hides a comment that claims the closing statement happened in the middle of the speech", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "seg-think-before-act",
        startSeconds: 69,
        endSeconds: 74,
        text: "I mean, in school, we're always told to think before you act.",
      },
      {
        id: "seg-overthinking",
        startSeconds: 74,
        endSeconds: 80,
        text: "And yeah, while buying the lawnmower probably wasn't the best decision, the problem arises.",
      },
      {
        id: "seg-closing",
        startSeconds: 145,
        endSeconds: 150,
        text: "Because if we want to make a difference, we're going to have to start listening to the most authentic voices within us.",
      },
    ];
    analysis.category_scores.clarity.specific_moments = [
      {
        timestamp: "1:12-1:15",
        comment:
          "The closing statement, while conceptually strong, lacks clarity due to subdued delivery.",
      },
    ];

    const sanitized = sanitizeAnalysisTimestamps(analysis, 150);

    expect(sanitized.category_scores.clarity.specific_moments).toEqual([]);
  });
});
