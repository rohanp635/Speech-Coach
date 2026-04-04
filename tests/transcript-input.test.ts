import { describe, expect, it } from "vitest";
import {
  chooseTranscriptInput,
  normalizeUserTranscript,
  toTimestamp,
} from "@/lib/transcript/input";

describe("transcript input helpers", () => {
  it("normalizes user transcript text by trimming extra whitespace", () => {
    expect(normalizeUserTranscript("  Hello world. \n\n This is a test.  ")).toBe(
      "Hello world.\n\nThis is a test.",
    );
  });

  it("prefers a user transcript over automatic transcription text", () => {
    const transcript = chooseTranscriptInput({
      userTranscript: "  User supplied text. ",
      automaticTranscript: {
        text: "Automatic transcript text.",
        segments: [
          {
            start: 0,
            end: 4.2,
            text: "Automatic transcript text.",
          },
        ],
      },
    });

    expect(transcript.source).toBe("user");
    expect(transcript.text).toBe("User supplied text.");
  });

  it("formats automatic transcript segments with timestamps when no user transcript is provided", () => {
    const transcript = chooseTranscriptInput({
      userTranscript: "",
      automaticTranscript: {
        text: "Automatic transcript text.",
        segments: [
          {
            start: 0,
            end: 4.2,
            text: "Opening thought.",
          },
          {
            start: 5,
            end: 9.5,
            text: "Second beat.",
          },
        ],
      },
    });

    expect(transcript.source).toBe("automatic");
    expect(transcript.text).toContain("[0:00-0:04] Opening thought.");
    expect(transcript.text).toContain("[0:05-0:10] Second beat.");
  });

  it("formats seconds as m:ss timestamps", () => {
    expect(toTimestamp(75.4)).toBe("1:15");
  });
});
