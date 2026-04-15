import { render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { AnalysisResults } from "@/components/analysis-results";
import { createMockAnalysis } from "@/lib/analysis/mock";

describe("AnalysisResults", () => {
  it("renders the key feedback sections from the analysis payload", () => {
    const analysis = createMockAnalysis({
      event: "Original Oratory",
      speechSection: "intro",
      speakerGoal: "sound more intentional",
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "segment-2",
        startSeconds: 12,
        endSeconds: 16,
        text: "Second segment comes later.",
      },
      {
        id: "segment-1",
        startSeconds: 4,
        endSeconds: 8,
        text: "First segment appears earlier.",
      },
    ];
    analysis.category_scores.clarity.specific_moments[0] = {
      ...analysis.category_scores.clarity.specific_moments[0]!,
      aligned_transcript_segments: [analysis.transcript_segments[0]!, analysis.transcript_segments[1]!],
    };

    render(
      createElement(AnalysisResults, {
        analysis,
      }),
    );

    expect(screen.getByText(/Judge Overview/i)).toBeInTheDocument();
    expect(screen.getByText(/Category Scores/i)).toBeInTheDocument();
    expect(screen.getByText(/Strongest Moments/i)).toBeInTheDocument();
    expect(screen.getByText(/Coach View/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Clarity",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ballot Comment/i)).toBeInTheDocument();

    const transcriptSection = screen.getByRole("heading", {
      name: "Transcript",
    }).closest("section");
    expect(transcriptSection).toBeInTheDocument();

    expect(
      within(transcriptSection as HTMLElement).getByText(
        "First segment appears earlier. Second segment comes later.",
      ),
    ).toBeInTheDocument();
    expect(
      within(transcriptSection as HTMLElement).queryByText(/Timestamped segments shown in transcript order\./i),
    ).not.toBeInTheDocument();
    expect(
      within(transcriptSection as HTMLElement).queryByText("0:04-0:08"),
    ).not.toBeInTheDocument();
    expect(
      within(transcriptSection as HTMLElement).queryByText("0:12-0:16"),
    ).not.toBeInTheDocument();

    const clarityMoment = screen.getByText("The opening thought lands with clean articulation and stable support.").closest("div");
    expect(within(clarityMoment as HTMLElement).getByText("0:04-0:16")).toBeInTheDocument();
    expect(
      within(clarityMoment as HTMLElement).queryByText("Transcript Excerpt"),
    ).not.toBeInTheDocument();
    expect(
      within(clarityMoment as HTMLElement).queryByText("0:04-0:08"),
    ).not.toBeInTheDocument();
    expect(
      within(clarityMoment as HTMLElement).queryByText("0:12-0:16"),
    ).not.toBeInTheDocument();
    expect(
      within(clarityMoment as HTMLElement).getByText("First segment appears earlier."),
    ).toBeInTheDocument();
    expect(
      within(clarityMoment as HTMLElement).getByText("Second segment comes later."),
    ).toBeInTheDocument();
  });

  it("renders untimed transcript text honestly when timestamped segments are unavailable", () => {
    const analysis = createMockAnalysis({
      event: "Original Oratory",
      speechSection: "intro",
      speakerGoal: "sound more intentional",
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = undefined;
    analysis.transcript_text = "Opening setup line.\n\nThe personal turn feels honest.";

    render(
      createElement(AnalysisResults, {
        analysis,
      }),
    );

    expect(
      screen.getByText(
        /Timing was unavailable for this transcript response, so the full transcript is shown without timestamps\./i,
      ),
    ).toBeInTheDocument();
    const transcriptSection = screen.getByRole("heading", {
      name: "Transcript",
    }).closest("section");

    expect(
      within(transcriptSection as HTMLElement).getByText(/Opening setup line\./i),
    ).toBeInTheDocument();
    expect(
      within(transcriptSection as HTMLElement).getByText(
        /The personal turn feels honest\./i,
      ),
    ).toBeInTheDocument();
  });

  it("renders the transcript as one body of text even when timestamped segments exist", () => {
    const analysis = createMockAnalysis({
      event: "Original Oratory",
      speechSection: "full speech",
      speakerGoal: "sound more intentional",
      originalFileName: "speech.mp4",
    });

    analysis.transcript_segments = [
      {
        id: "segment-1",
        startSeconds: 1,
        endSeconds: 8,
        text: "My aunt has three favorite hobbies, doing crosswords.",
      },
      {
        id: "segment-2",
        startSeconds: 8,
        endSeconds: 16,
        text: "Every day brings a new box.",
      },
    ];

    render(createElement(AnalysisResults, { analysis }));

    const transcriptSection = screen.getByRole("heading", {
      name: "Transcript",
    }).closest("section");

    expect(
      within(transcriptSection as HTMLElement).getByText(
        "My aunt has three favorite hobbies, doing crosswords. Every day brings a new box.",
      ),
    ).toBeInTheDocument();
    expect(
      within(transcriptSection as HTMLElement).queryAllByRole("listitem"),
    ).toHaveLength(0);
  });
});
