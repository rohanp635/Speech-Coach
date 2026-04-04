// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";
import { POST as uploadVideo } from "../app/api/upload/route";
import { POST as analyzeUpload } from "../app/api/analyze/route";
import { analysisResultSchema } from "@/lib/analysis/schema";
import { deleteUploadById, uploadExists } from "@/lib/server/upload-store";

describe("POST /api/analyze", () => {
  const createdUploadIds: string[] = [];

  afterEach(async () => {
    await Promise.all(createdUploadIds.splice(0).map(deleteUploadById));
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
        }),
        headers: {
          "content-type": "application/json",
        },
      }),
    );

    expect(analyzeResponse.status).toBe(200);

    const payload = await analyzeResponse.json();

    expect(() => analysisResultSchema.parse(payload.analysis)).not.toThrow();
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
