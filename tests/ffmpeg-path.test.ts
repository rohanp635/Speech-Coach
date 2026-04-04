// @vitest-environment node

import { describe, expect, it } from "vitest";
import { pickFfmpegPath, resolveFfmpegPath } from "@/lib/media/ffmpeg";

describe("resolveFfmpegPath", () => {
  it("resolves the installed ffmpeg binary from the real package location", () => {
    const resolvedPath = resolveFfmpegPath();

    expect(resolvedPath).toContain("node_modules/ffmpeg-static/ffmpeg");
    expect(resolvedPath.startsWith("/ROOT/")).toBe(false);
  });

  it("skips a bundled pseudo-path and falls back to the real workspace binary", () => {
    const resolvedPath = pickFfmpegPath(
      [
        "[project]/node_modules/ffmpeg-static/ffmpeg",
        "/Users/rohanpal/Documents/GitHub/Speech Coach/node_modules/ffmpeg-static/ffmpeg",
        "ffmpeg",
      ],
      (candidate) =>
        candidate ===
        "/Users/rohanpal/Documents/GitHub/Speech Coach/node_modules/ffmpeg-static/ffmpeg",
    );

    expect(resolvedPath).toBe(
      "/Users/rohanpal/Documents/GitHub/Speech Coach/node_modules/ffmpeg-static/ffmpeg",
    );
  });
});
