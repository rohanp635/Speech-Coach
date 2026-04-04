export type AutomaticTranscript = {
  text: string;
  segments?: Array<{
    start: number;
    end: number;
    text: string;
  }>;
};

export type PreparedTranscript = {
  source: "user" | "automatic";
  text: string;
};

export function normalizeUserTranscript(text: string | undefined | null) {
  if (!text) {
    return "";
  }

  return text
    .trim()
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

export function toTimestamp(totalSeconds: number) {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function chooseTranscriptInput(input: {
  userTranscript?: string;
  automaticTranscript: AutomaticTranscript;
}): PreparedTranscript {
  const userTranscript = normalizeUserTranscript(input.userTranscript);

  if (userTranscript) {
    return {
      source: "user",
      text: userTranscript,
    };
  }

  const segments = input.automaticTranscript.segments ?? [];

  if (segments.length === 0) {
    return {
      source: "automatic",
      text: input.automaticTranscript.text.trim(),
    };
  }

  return {
    source: "automatic",
    text: segments
      .map(
        (segment) =>
          `[${toTimestamp(segment.start)}-${toTimestamp(segment.end)}] ${segment.text.trim()}`,
      )
      .join("\n"),
  };
}
