// @vitest-environment node

import { afterEach, describe, expect, it } from "vitest";
import { POST } from "../app/api/upload/route";
import { deleteUploadById } from "@/lib/server/upload-store";

describe("POST /api/upload", () => {
  const createdUploadIds: string[] = [];

  afterEach(async () => {
    await Promise.all(createdUploadIds.splice(0).map(deleteUploadById));
  });

  it("accepts a supported video file and returns an upload id", async () => {
    const formData = new FormData();
    formData.set(
      "video",
      new File([new Uint8Array([0, 1, 2, 3])], "speech.mp4", {
        type: "video/mp4",
      }),
    );
    formData.set("event", "Original Oratory");

    const request = new Request("http://localhost/api/upload", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    const payload = await response.json();

    createdUploadIds.push(payload.uploadId);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      uploadId: expect.any(String),
      fileName: "speech.mp4",
      contentType: "video/mp4",
    });
  });

  it("rejects unsupported file types", async () => {
    const formData = new FormData();
    formData.set(
      "video",
      new File(["hello"], "notes.txt", {
        type: "text/plain",
      }),
    );

    const request = new Request("http://localhost/api/upload", {
      method: "POST",
      body: formData,
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(400);
    expect(payload.error).toMatch(/Unsupported video format/i);
  });
});
