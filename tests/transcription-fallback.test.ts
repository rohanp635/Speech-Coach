// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { transcribeAudioFile } from "@/lib/openai/transcription";

describe("transcribeAudioFile", () => {
  it("requests word-level timestamps for whisper-1", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "speech-coach-"));
    const audioPath = path.join(tempDir, "sample-audio.mp3");
    await writeFile(audioPath, Buffer.from([0, 1, 2, 3]));

    try {
      const create = vi.fn().mockResolvedValueOnce({
        text: "Recovered transcript text.",
        segments: [],
        words: [
          {
            start: 82.1,
            end: 82.5,
            word: "overthinking",
          },
        ],
      });

      const result = await transcribeAudioFile(
        {
          audio: {
            transcriptions: {
              create,
            },
          },
        },
        audioPath,
        "whisper-1",
      );

      expect(create).toHaveBeenCalledTimes(1);
      expect(create.mock.calls[0]?.[0]).toMatchObject({
        model: "whisper-1",
        response_format: "verbose_json",
        timestamp_granularities: ["word", "segment"],
      });
      expect(result.words).toEqual([
        {
          start: 82.1,
          end: 82.5,
          word: "overthinking",
        },
      ]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("returns canonical transcript segments for verbose_json responses", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "speech-coach-"));
    const audioPath = path.join(tempDir, "sample-audio.mp3");
    await writeFile(audioPath, Buffer.from([0, 1, 2, 3]));

    try {
      const create = vi.fn().mockResolvedValueOnce({
        text: "Opening setup line. Second beat.",
        segments: [
          {
            start: 12,
            end: 20,
            text: "Opening setup line.",
          },
          {
            start: 21,
            end: 28.5,
            text: "  Second beat.  ",
          },
        ],
      });

      const result = await transcribeAudioFile(
        {
          audio: {
            transcriptions: {
              create,
            },
          },
        },
        audioPath,
        "gpt-4o-mini-transcribe",
      );

      expect(create).toHaveBeenCalledTimes(1);
      expect(create.mock.calls[0]?.[0]).toMatchObject({
        model: "gpt-4o-mini-transcribe",
        response_format: "verbose_json",
        timestamp_granularities: ["segment"],
      });
      expect(result).toEqual({
        text: "Opening setup line. Second beat.",
        segments: [
          {
            start: 12,
            end: 20,
            text: "Opening setup line.",
          },
          {
            start: 21,
            end: 28.5,
            text: "  Second beat.  ",
          },
        ],
        words: undefined,
        transcriptSegments: [
          {
            id: "seg-1",
            startSeconds: 12,
            endSeconds: 20,
            text: "Opening setup line.",
          },
          {
            id: "seg-2",
            startSeconds: 21,
            endSeconds: 28.5,
            text: "Second beat.",
          },
        ],
        responseFormat: "verbose_json",
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("retries with json when the model rejects verbose_json", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "speech-coach-"));
    const audioPath = path.join(tempDir, "sample-audio.mp3");
    await writeFile(audioPath, Buffer.from([0, 1, 2, 3]));

    try {
      const create = vi
        .fn()
        .mockRejectedValueOnce(
          new Error(
            "400 response_format 'verbose_json' is not compatible with model 'gpt-4o-mini-transcribe-api-ev3'. Use 'json' or 'text' instead.",
          ),
        )
        .mockResolvedValueOnce({
          text: "Recovered transcript text.",
        });

      const result = await transcribeAudioFile(
        {
          audio: {
            transcriptions: {
              create,
            },
          },
        },
        audioPath,
        "gpt-4o-mini-transcribe-api-ev3",
      );

      expect(create).toHaveBeenCalledTimes(2);
      expect(create.mock.calls[0]?.[0]).toMatchObject({
        model: "gpt-4o-mini-transcribe-api-ev3",
        response_format: "verbose_json",
        timestamp_granularities: ["segment"],
      });
      expect(create.mock.calls[1]?.[0]).toMatchObject({
        model: "gpt-4o-mini-transcribe-api-ev3",
        response_format: "json",
      });
      expect(result).toEqual({
        text: "Recovered transcript text.",
        segments: undefined,
        words: undefined,
        transcriptSegments: undefined,
        responseFormat: "json",
      });
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("does not swallow unrelated transcription errors", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "speech-coach-"));
    const audioPath = path.join(tempDir, "sample-audio.mp3");
    await writeFile(audioPath, Buffer.from([0, 1, 2, 3]));

    try {
      const create = vi.fn().mockRejectedValue(new Error("401 invalid api key"));

      await expect(
        transcribeAudioFile(
          {
            audio: {
              transcriptions: {
                create,
              },
            },
          },
          audioPath,
          "gpt-4o-mini-transcribe",
        ),
      ).rejects.toThrow("401 invalid api key");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
