import { describe, expect, it } from "vitest";
import { buildAudioReviewUserContent } from "@/lib/analysis/prompt";

describe("buildAudioReviewUserContent", () => {
  it("uses input_audio without sending an audio file_id", () => {
    const content = buildAudioReviewUserContent({
      event: "Original Oratory",
      speechSection: "full speech",
      speakerGoal: "sound more dynamic",
      transcriptText: "Sample transcript.",
      featureSummary: "Pitch range is moderate.",
      audioBase64: "ZmFrZS1hdWRpby1ieXRlcw==",
    });

    expect(content).toHaveLength(2);
    expect(content[0]).toMatchObject({ type: "text" });
    expect(content[1]).toMatchObject({
      type: "input_audio",
      input_audio: {
        data: "ZmFrZS1hdWRpby1ieXRlcw==",
        format: "mp3",
      },
    });
    expect(content.some((item) => item.type === "file")).toBe(false);
  });
});
