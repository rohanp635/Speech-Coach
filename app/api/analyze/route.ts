import { NextResponse } from "next/server";
import { runAnalysisForUpload } from "@/lib/analysis/run-analysis";
import { deleteUploadById, getUploadById } from "@/lib/server/upload-store";

type AnalyzeRequestBody = {
  uploadId?: string;
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  transcript?: string;
  rubric?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalyzeRequestBody;

    if (!body.uploadId) {
      return NextResponse.json(
        { error: "uploadId is required." },
        { status: 400 },
      );
    }

    const upload = await getUploadById(body.uploadId);

    if (!upload) {
      return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    }

    try {
      const result = await runAnalysisForUpload(upload, {
        event: body.event,
        speechSection: body.speechSection,
        speakerGoal: body.speakerGoal,
        transcript: body.transcript,
        rubric: body.rubric,
      });

      return NextResponse.json({
        uploadId: upload.uploadId,
        analysis: result.analysis,
        meta: {
          mode: result.mode,
          transcriptSource: result.transcriptSource,
        },
      });
    } finally {
      await deleteUploadById(upload.uploadId);
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analysis failed unexpectedly.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
