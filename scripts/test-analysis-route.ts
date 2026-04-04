import path from "node:path";
import { readFile } from "node:fs/promises";
import { createUploadRecord, deleteUploadById } from "../src/lib/server/upload-store";
import { runAnalysisForUpload } from "../src/lib/analysis/run-analysis";

const inputPath = process.argv[2] || process.env.SAMPLE_VIDEO_PATH;

if (!inputPath) {
  console.error("Provide a video path or set SAMPLE_VIDEO_PATH.");
  process.exit(1);
}

void main();

function guessContentType(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".mov") {
    return "video/quicktime";
  }

  if (ext === ".webm") {
    return "video/webm";
  }

  return "video/mp4";
}

async function main() {
  if (!inputPath) {
    throw new Error("Provide a video path or set SAMPLE_VIDEO_PATH.");
  }

  const absolutePath = path.resolve(process.cwd(), inputPath);
  const sourceBuffer = await readFile(absolutePath);
  const upload = await createUploadRecord({
    file: new File([sourceBuffer], path.basename(absolutePath), {
      type: guessContentType(absolutePath),
    }),
    metadata: {
      event: "Original Oratory",
      speechSection: "full speech",
    },
  });

  try {
    const result = await runAnalysisForUpload(upload, {});
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await deleteUploadById(upload.uploadId);
  }
}
