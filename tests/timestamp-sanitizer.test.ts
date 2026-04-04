import { describe, expect, it } from "vitest";
import { createMockAnalysis } from "@/lib/analysis/mock";
import { sanitizeAnalysisTimestamps } from "@/lib/analysis/timestamps";

describe("sanitizeAnalysisTimestamps", () => {
  it("replaces category timestamps that exceed the clip duration", () => {
    const analysis = createMockAnalysis({
      originalFileName: "speech.mp4",
    });

    analysis.category_scores.clarity.specific_moments[0]!.timestamp = "14:10-14:22";

    const sanitized = sanitizeAnalysisTimestamps(analysis, 13 * 60 + 5);

    expect(sanitized.category_scores.clarity.specific_moments[0]!.timestamp).toBe(
      "Timestamp uncertain",
    );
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
