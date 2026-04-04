import { promisify } from "node:util";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const execFileAsync = promisify(execFile);
const ffmpegBinaryEnvVar = "FFMPEG_BIN";

export function pickFfmpegPath(
  candidates: string[],
  existsSync: (candidate: string) => boolean = fs.existsSync,
) {
  for (const candidate of candidates) {
    const looksLikeBareCommand = !candidate.includes(path.sep) && !candidate.includes("/");

    if (looksLikeBareCommand || existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function resolveFfmpegPath() {
  if (process.env[ffmpegBinaryEnvVar]) {
    return process.env[ffmpegBinaryEnvVar]!;
  }

  const executableName = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  const candidates = [
    path.join(process.cwd(), "node_modules", "ffmpeg-static", executableName),
    path.join(path.dirname(process.execPath), executableName),
    executableName,
  ];
  const resolvedPath = pickFfmpegPath(candidates, fs.existsSync);

  if (resolvedPath) {
    return resolvedPath;
  }

  throw new Error(
    `ffmpeg is not available. Checked: ${candidates.join(", ")}. Install ffmpeg-static or set FFMPEG_BIN.`,
  );
}

async function runFfmpeg(args: string[]) {
  try {
    await execFileAsync(resolveFfmpegPath(), args);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown ffmpeg execution error.";

    throw new Error(`ffmpeg preprocessing failed: ${message}`);
  }
}

export async function extractAudioAssets(videoPath: string) {
  const outputDir = path.dirname(videoPath);
  const wavPath = path.join(outputDir, "analysis-audio.wav");
  const mp3Path = path.join(outputDir, "analysis-audio.mp3");

  await runFfmpeg([
    "-y",
    "-i",
    videoPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-c:a",
    "pcm_s16le",
    wavPath,
  ]);

  await runFfmpeg([
    "-y",
    "-i",
    videoPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "64k",
    mp3Path,
  ]);

  return { wavPath, mp3Path };
}
