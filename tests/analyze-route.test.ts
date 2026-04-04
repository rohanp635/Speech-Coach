// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as uploadVideo } from "../app/api/upload/route";
import { POST as analyzeUpload } from "../app/api/analyze/route";
import { analysisResultSchema } from "@/lib/analysis/schema";
import { deleteUploadById, uploadExists } from "@/lib/server/upload-store";

vi.mock("@/lib/openai/client", () => ({
  getOpenAIClient: vi.fn(),
}));

vi.mock("@/lib/media/ffmpeg", () => ({
  extractAudioAssets: vi.fn(),
}));

vi.mock("@/lib/media/audio-features", () => ({
  analyzeAudioFeatures: vi.fn(),
  summarizeAudioFeatures: vi.fn(() => "Mock audio feature summary."),
}));

vi.mock("@/lib/openai/transcription", () => ({
  transcribeAudioFile: vi.fn(),
}));

describe("POST /api/analyze", () => {
  const createdUploadIds: string[] = [];

  afterEach(async () => {
    await Promise.all(createdUploadIds.splice(0).map(deleteUploadById));
    vi.resetAllMocks();
  });

  it("returns schema-valid mock analysis for a known upload", async () => {
    const formData = new FormData();
    formData.set(
      "video",
      new File([new Uint8Array([0, 1, 2, 3])], "speech.mp4", {
        type: "video/mp4",
      }),
    );
    formData.set("event", "Original Oratory");
    formData.set("speechSection", "full speech");
    formData.set("speakerGoal", "Become more dynamic without sounding fake.");

    const uploadResponse = await uploadVideo(
      new Request("http://localhost/api/upload", {
        method: "POST",
        body: formData,
      }),
    );
    const uploadPayload = await uploadResponse.json();

    createdUploadIds.push(uploadPayload.uploadId);

      const analyzeResponse = await analyzeUpload(
        new Request("http://localhost/api/analyze", {
          method: "POST",
          body: JSON.stringify({
            uploadId: uploadPayload.uploadId,
            event: "Original Oratory",
            speechSection: "full speech",
            speakerGoal: "Become more dynamic without sounding fake.",
            transcript: "User supplied transcript that should not relabel mock evidence.",
          }),
          headers: {
            "content-type": "application/json",
          },
      }),
    );

    expect(analyzeResponse.status).toBe(200);

    const payload = await analyzeResponse.json();

      expect(() => analysisResultSchema.parse(payload.analysis)).not.toThrow();
      expect(payload.meta?.transcriptSource).toBe("mock");
      expect(payload.analysis.transcript_segments).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
          id: expect.any(String),
          startSeconds: expect.any(Number),
          endSeconds: expect.any(Number),
          text: expect.any(String),
        }),
      ]),
    );
    expect(
      payload.analysis.category_scores.clarity.specific_moments[0]
        ?.aligned_transcript_segments,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: expect.any(String),
        }),
      ]),
    );
  });

  it("returns untimed transcript text in live json-fallback mode without inventing aligned evidence", async () => {
    const previousMode = process.env.ANALYSIS_MODE;
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "speech-coach-live-"));

    try {
      const audioPath = `${tempDir}/sample.mp3`;
      await writeFile(audioPath, Buffer.from([0, 1, 2, 3]));

      const extractAudioAssets = await import("@/lib/media/ffmpeg");
      const audioFeatures = await import("@/lib/media/audio-features");
      const openaiClient = await import("@/lib/openai/client");
      const transcription = await import("@/lib/openai/transcription");

      vi.mocked(extractAudioAssets.extractAudioAssets).mockResolvedValue({
        mp3Path: audioPath,
        wavPath: `${tempDir}/sample.wav`,
      } as Awaited<ReturnType<typeof extractAudioAssets.extractAudioAssets>>);
      vi.mocked(audioFeatures.analyzeAudioFeatures).mockResolvedValue({
        durationSeconds: 90,
        averagePitchHz: 180,
        pitchRangeHz: { min: 150, max: 210 },
        averageRms: 0.2,
        rmsVariation: 0.03,
        pauseCount: 1,
        longestPauseSeconds: 0.4,
        totalPauseSeconds: 0.4,
      });

      const mockOpenAIClient = {
        audio: {
          transcriptions: {
            create: vi.fn(),
          },
        },
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue({
              choices: [
                {
                  message: {
                    content:
                      "1. Vocal strengths\n2. Delivery risks\n3. Most useful audio evidence\n4. Confidence notes",
                  },
                },
              ],
            }),
            parse: vi.fn().mockResolvedValue({
              choices: [
                {
                  message: {
                    parsed: {
                      judge_overview:
                        "The delivery is strong but could use more shaped pacing.",
                      category_scores: {
                        clarity: {
                          score: 8,
                          why_this_score: "Clarity is solid overall.",
                          specific_moments: [
                            {
                              timestamp: "0:12-0:18",
                              comment: "The opening image lands clearly.",
                            },
                          ],
                          how_to_improve: ["Tighten transitions slightly."],
                        },
                        volume: {
                          score: 7,
                          why_this_score: "Volume is steady.",
                          specific_moments: [
                            {
                              timestamp: "0:40-0:46",
                              comment: "The release softens here.",
                            },
                          ],
                          how_to_improve: ["Finish sentences with more support."],
                        },
                        pacing: {
                          score: 7,
                          why_this_score: "Pacing is mostly controlled.",
                          specific_moments: [
                            {
                              timestamp: "1:00-1:06",
                              comment: "The transition speeds up.",
                            },
                          ],
                          how_to_improve: ["Add a brief beat before major claims."],
                        },
                        tone: {
                          score: 8,
                          why_this_score: "Tone stays sincere.",
                          specific_moments: [
                            {
                              timestamp: "0:55-1:01",
                              comment: "The emotional turn feels committed.",
                            },
                          ],
                          how_to_improve: ["Widen contrast between sections."],
                        },
                        pauses: {
                          score: 6,
                          why_this_score: "Pause structure could be stronger.",
                          specific_moments: [
                            {
                              timestamp: "1:15-1:20",
                              comment: "A pause before the payoff would help.",
                            },
                          ],
                          how_to_improve: ["Mark intentional silence before impact lines."],
                        },
                        posture_and_eye_contact: {
                          score: 7,
                          why_this_score: "Presence is steady.",
                          specific_moments: [
                            {
                              timestamp: "0:30-0:36",
                              comment: "Direct focus supports credibility.",
                            },
                          ],
                          how_to_improve: ["Allow more physical release at transitions."],
                        },
                        facial_expressions: {
                          score: 7,
                          why_this_score: "Facial engagement is mostly aligned.",
                          specific_moments: [
                            {
                              timestamp: "1:24-1:29",
                              comment: "The reaction reinforces the emotional shift.",
                            },
                          ],
                          how_to_improve: ["Make the facial contrast more deliberate."],
                        },
                      },
                      strongest_moments: [
                        {
                          timestamp: "0:55-1:01",
                          comment: "The personal turn feels honest.",
                        },
                      ],
                      highest_return_fixes: [
                        "Hold sentence endings longer.",
                        "Add more intentional pauses.",
                      ],
                      coach_view: {
                        natural_strengths: ["Credible sincerity."],
                        default_habits: ["Transitions speed up."],
                        main_limiters: ["Pause structure is thin."],
                        drills: ["Run short chunks with one pause target each."],
                      },
                      ballot_comment: "A strong base with room for cleaner delivery shape.",
                    },
                  },
                },
              ],
            }),
          },
        },
      };

      vi.mocked(openaiClient.getOpenAIClient).mockReturnValue(mockOpenAIClient as never);
      vi.mocked(transcription.transcribeAudioFile).mockResolvedValue({
        text: "Opening setup line. The personal turn feels honest.",
        segments: undefined,
        transcriptSegments: undefined,
        responseFormat: "json",
      });

      const formData = new FormData();
      formData.set(
        "video",
        new File([new Uint8Array([0, 1, 2, 3])], "speech.mp4", {
          type: "video/mp4",
        }),
      );

      const uploadResponse = await uploadVideo(
        new Request("http://localhost/api/upload", {
          method: "POST",
          body: formData,
        }),
      );
      const uploadPayload = await uploadResponse.json();

      createdUploadIds.push(uploadPayload.uploadId);

      const analyzeResponse = await analyzeUpload(
        new Request("http://localhost/api/analyze", {
          method: "POST",
          body: JSON.stringify({
            uploadId: uploadPayload.uploadId,
          }),
          headers: {
            "content-type": "application/json",
          },
        }),
      );

      expect(analyzeResponse.status).toBe(200);

      const payload = await analyzeResponse.json();

      expect(() => analysisResultSchema.parse(payload.analysis)).not.toThrow();
      expect(payload.analysis.transcript_segments).toBeUndefined();
      expect(payload.analysis.transcript_text).toBe(
        "Opening setup line. The personal turn feels honest.",
      );
      expect(
        payload.analysis.category_scores.clarity.specific_moments[0]
          ?.aligned_transcript_segments,
      ).toBeUndefined();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
      if (previousMode === undefined) {
        delete process.env.ANALYSIS_MODE;
      } else {
        process.env.ANALYSIS_MODE = previousMode;
      }
    }
  });

  it("deletes the temporary upload after analysis completes", async () => {
    const formData = new FormData();
    formData.set(
      "video",
      new File([new Uint8Array([0, 1, 2, 3])], "speech.mp4", {
        type: "video/mp4",
      }),
    );

    const uploadResponse = await uploadVideo(
      new Request("http://localhost/api/upload", {
        method: "POST",
        body: formData,
      }),
    );
    const uploadPayload = await uploadResponse.json();

    const analyzeResponse = await analyzeUpload(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        body: JSON.stringify({
          uploadId: uploadPayload.uploadId,
        }),
        headers: {
          "content-type": "application/json",
        },
      }),
    );

    expect(analyzeResponse.status).toBe(200);
    expect(await uploadExists(uploadPayload.uploadId)).toBe(false);
  });

  it("returns 404 for an unknown upload id", async () => {
    const analyzeResponse = await analyzeUpload(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        body: JSON.stringify({
          uploadId: "missing-upload",
        }),
        headers: {
          "content-type": "application/json",
        },
      }),
    );

    expect(analyzeResponse.status).toBe(404);
  });

  it("deletes the temporary upload when analysis fails", async () => {
    const previousMode = process.env.ANALYSIS_MODE;
    const previousApiKey = process.env.OPENAI_API_KEY;

    try {
      process.env.ANALYSIS_MODE = "live";
      delete process.env.OPENAI_API_KEY;

      const formData = new FormData();
      formData.set(
        "video",
        new File([new Uint8Array([0, 1, 2, 3])], "speech.mp4", {
          type: "video/mp4",
        }),
      );

      const uploadResponse = await uploadVideo(
        new Request("http://localhost/api/upload", {
          method: "POST",
          body: formData,
        }),
      );
      const uploadPayload = await uploadResponse.json();

      const analyzeResponse = await analyzeUpload(
        new Request("http://localhost/api/analyze", {
          method: "POST",
          body: JSON.stringify({
            uploadId: uploadPayload.uploadId,
          }),
          headers: {
            "content-type": "application/json",
          },
        }),
      );

      expect(analyzeResponse.status).toBe(500);
      expect(await uploadExists(uploadPayload.uploadId)).toBe(false);
    } finally {
      if (previousMode === undefined) {
        delete process.env.ANALYSIS_MODE;
      } else {
        process.env.ANALYSIS_MODE = previousMode;
      }

      if (previousApiKey === undefined) {
        delete process.env.OPENAI_API_KEY;
      } else {
        process.env.OPENAI_API_KEY = previousApiKey;
      }
    }
  });
});
