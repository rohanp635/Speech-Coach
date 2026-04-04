import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const allowedVideoTypes = new Set(["video/mp4", "video/quicktime", "video/webm"]);
const defaultMaxUploadMegabytes = 100;
const uploadRoot = path.join(process.cwd(), "tmp", "uploads");

export type UploadRecord = {
  uploadId: string;
  fileName: string;
  contentType: string;
  size: number;
  videoPath: string;
  createdAt: string;
  metadata: {
    event?: string;
    speechSection?: string;
    speakerGoal?: string;
    transcript?: string;
    rubric?: string;
  };
};

function sanitizeFileExtension(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  return ext || ".bin";
}

function getUploadDir(uploadId: string) {
  return path.join(uploadRoot, uploadId);
}

function getMetadataPath(uploadId: string) {
  return path.join(getUploadDir(uploadId), "metadata.json");
}

export function getAllowedVideoTypes() {
  return [...allowedVideoTypes];
}

export function getMaxUploadBytes() {
  const mb = Number(process.env.MAX_UPLOAD_MB ?? defaultMaxUploadMegabytes);
  return mb * 1024 * 1024;
}

export async function createUploadRecord(input: {
  file: File;
  metadata: UploadRecord["metadata"];
}) {
  const uploadId = randomUUID();
  const uploadDir = getUploadDir(uploadId);
  const videoPath = path.join(uploadDir, `source${sanitizeFileExtension(input.file.name)}`);

  await mkdir(uploadDir, { recursive: true });
  await writeFile(videoPath, Buffer.from(await input.file.arrayBuffer()));

  const uploadRecord: UploadRecord = {
    uploadId,
    fileName: input.file.name,
    contentType: input.file.type,
    size: input.file.size,
    videoPath,
    createdAt: new Date().toISOString(),
    metadata: input.metadata,
  };

  await writeFile(getMetadataPath(uploadId), JSON.stringify(uploadRecord, null, 2));

  return uploadRecord;
}

export async function getUploadById(uploadId: string) {
  try {
    const metadata = await readFile(getMetadataPath(uploadId), "utf8");
    return JSON.parse(metadata) as UploadRecord;
  } catch {
    return null;
  }
}

export async function deleteUploadById(uploadId: string) {
  await rm(getUploadDir(uploadId), { recursive: true, force: true });
}

export async function uploadExists(uploadId: string) {
  try {
    await stat(getMetadataPath(uploadId));
    return true;
  } catch {
    return false;
  }
}

export function validateVideoFile(file: File) {
  if (!allowedVideoTypes.has(file.type)) {
    return {
      ok: false as const,
      error: `Unsupported video format. Allowed types: ${getAllowedVideoTypes().join(", ")}`,
    };
  }

  if (file.size > getMaxUploadBytes()) {
    return {
      ok: false as const,
      error: `File exceeds the ${Math.round(getMaxUploadBytes() / (1024 * 1024))} MB upload limit.`,
    };
  }

  return { ok: true as const };
}
