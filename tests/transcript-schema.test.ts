import { describe, expect, it } from "vitest";
import { transcriptSegmentSchema } from "@/lib/analysis/transcript-schema";

describe("transcriptSegmentSchema", () => {
  it("accepts a timestamped transcript segment", () => {
    expect(() =>
      transcriptSegmentSchema.parse({
        id: "seg-1",
        startSeconds: 12,
        endSeconds: 20,
        text: "Opening setup line.",
      }),
    ).not.toThrow();
  });
});
