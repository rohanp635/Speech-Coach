import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { AnalysisResults } from "@/components/analysis-results";
import { createMockAnalysis } from "@/lib/analysis/mock";

describe("AnalysisResults", () => {
  it("renders the key feedback sections from the analysis payload", () => {
    render(
      createElement(AnalysisResults, {
        analysis: createMockAnalysis({
          event: "Original Oratory",
          speechSection: "intro",
          speakerGoal: "sound more intentional",
          originalFileName: "speech.mp4",
        }),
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
  });
});
