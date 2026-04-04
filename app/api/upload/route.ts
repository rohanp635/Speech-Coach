import { NextResponse } from "next/server";
import { createUploadRecord, validateVideoFile } from "@/lib/server/upload-store";

export async function POST(request: Request) {
  const formData = await request.formData();
  const video = formData.get("video");

  if (!(video instanceof File)) {
    return NextResponse.json(
      { error: "A video file is required." },
      { status: 400 },
    );
  }

  const validation = validateVideoFile(video);

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const upload = await createUploadRecord({
    file: video,
    metadata: {
      event: formData.get("event")?.toString(),
      speechSection: formData.get("speechSection")?.toString(),
      speakerGoal: formData.get("speakerGoal")?.toString(),
      transcript: formData.get("transcript")?.toString(),
      rubric: formData.get("rubric")?.toString(),
    },
  });

  return NextResponse.json({
    uploadId: upload.uploadId,
    fileName: upload.fileName,
    contentType: upload.contentType,
    size: upload.size,
  });
}
