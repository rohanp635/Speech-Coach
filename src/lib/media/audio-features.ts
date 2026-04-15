import { readFile } from "node:fs/promises";
import { YIN } from "pitchfinder";
import { decode } from "wav-decoder";

const frameSize = 2048;
const hopSize = 1024;
const pauseWindowSeconds = 0.05;
const silenceThreshold = 0.015;

export type PauseSpan = {
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
};

export type AudioFeatureSummary = {
  durationSeconds: number;
  averagePitchHz: number | null;
  pitchRangeHz: { min: number; max: number } | null;
  averageRms: number;
  rmsVariation: number;
  pauseCount: number;
  longestPauseSeconds: number;
  totalPauseSeconds: number;
  pauseSpans: PauseSpan[];
};

export async function analyzeAudioFeatures(wavPath: string): Promise<AudioFeatureSummary> {
  const buffer = await readFile(wavPath);
  const audioData = await decode(buffer);
  const samples = audioData.channelData[0];

  if (!samples || samples.length === 0) {
    throw new Error("No audio samples were available for feature extraction.");
  }

  const detector = YIN({ sampleRate: audioData.sampleRate });
  const pitches: number[] = [];
  const rmsValues: number[] = [];

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frame = samples.slice(start, start + frameSize);
    const rms = rootMeanSquare(frame);

    rmsValues.push(rms);

    if (rms < silenceThreshold) {
      continue;
    }

    const pitch = detector(frame);

    if (typeof pitch === "number" && Number.isFinite(pitch)) {
      pitches.push(pitch);
    }
  }

  const { pauseCount, longestPauseSeconds, totalPauseSeconds, pauseSpans } = detectPauses(
    samples,
    audioData.sampleRate,
  );

  return {
    durationSeconds: samples.length / audioData.sampleRate,
    averagePitchHz: average(pitches),
    pitchRangeHz:
      pitches.length > 0
        ? {
            min: Math.min(...pitches),
            max: Math.max(...pitches),
          }
        : null,
    averageRms: average(rmsValues) ?? 0,
    rmsVariation: standardDeviation(rmsValues),
    pauseCount,
    longestPauseSeconds,
    totalPauseSeconds,
    pauseSpans,
  };
}

export function summarizeAudioFeatures(features: AudioFeatureSummary) {
  const pitchSummary = features.pitchRangeHz
    ? `Average pitch ${Math.round(features.averagePitchHz ?? 0)} Hz with a range from ${Math.round(features.pitchRangeHz.min)} Hz to ${Math.round(features.pitchRangeHz.max)} Hz.`
    : "Pitch could not be estimated reliably from the extracted audio.";

  return [
    `Duration: ${features.durationSeconds.toFixed(1)} seconds.`,
    pitchSummary,
    `Average loudness (RMS): ${features.averageRms.toFixed(4)} with variation ${features.rmsVariation.toFixed(4)}.`,
    `Detected ${features.pauseCount} pauses above ${Math.round(pauseWindowSeconds * 1000)} ms; longest pause ${features.longestPauseSeconds.toFixed(2)} seconds; total pause time ${features.totalPauseSeconds.toFixed(2)} seconds.`,
    summarizePauseSpans(features.pauseSpans),
  ].join(" ");
}

function detectPauses(samples: Float32Array, sampleRate: number) {
  const windowSize = Math.max(1, Math.round(sampleRate * pauseWindowSeconds));
  let currentPauseWindows = 0;
  let currentPauseStartSeconds: number | null = null;
  let pauseCount = 0;
  let longestPauseSeconds = 0;
  let totalPauseSeconds = 0;
  const pauseSpans: PauseSpan[] = [];

  for (let start = 0; start < samples.length; start += windowSize) {
    const frame = samples.slice(start, Math.min(samples.length, start + windowSize));
    const rms = rootMeanSquare(frame);

    if (rms < silenceThreshold) {
      if (currentPauseStartSeconds === null) {
        currentPauseStartSeconds = start / sampleRate;
      }
      currentPauseWindows += 1;
      continue;
    }

    if (currentPauseWindows > 0) {
      const pauseLength = currentPauseWindows * pauseWindowSeconds;

      if (pauseLength >= 0.25) {
        const pauseEndSeconds = start / sampleRate;
        pauseCount += 1;
        totalPauseSeconds += pauseLength;
        longestPauseSeconds = Math.max(longestPauseSeconds, pauseLength);
        pauseSpans.push({
          startSeconds: currentPauseStartSeconds ?? Math.max(0, pauseEndSeconds - pauseLength),
          endSeconds: pauseEndSeconds,
          durationSeconds: pauseLength,
        });
      }
    }

    currentPauseWindows = 0;
    currentPauseStartSeconds = null;
  }

  if (currentPauseWindows > 0) {
    const pauseLength = currentPauseWindows * pauseWindowSeconds;

    if (pauseLength >= 0.25) {
      const pauseEndSeconds = samples.length / sampleRate;
      pauseCount += 1;
      totalPauseSeconds += pauseLength;
      longestPauseSeconds = Math.max(longestPauseSeconds, pauseLength);
      pauseSpans.push({
        startSeconds: currentPauseStartSeconds ?? Math.max(0, pauseEndSeconds - pauseLength),
        endSeconds: pauseEndSeconds,
        durationSeconds: pauseLength,
      });
    }
  }

  return { pauseCount, longestPauseSeconds, totalPauseSeconds, pauseSpans };
}

function rootMeanSquare(values: Float32Array) {
  if (values.length === 0) {
    return 0;
  }

  let sum = 0;

  for (const value of values) {
    sum += value * value;
  }

  return Math.sqrt(sum / values.length);
}

function average(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[]) {
  const mean = average(values);

  if (mean === null || values.length === 0) {
    return 0;
  }

  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;

  return Math.sqrt(variance);
}

function summarizePauseSpans(pauseSpans: PauseSpan[]) {
  if (pauseSpans.length === 0) {
    return "No notable pauses were detected.";
  }

  const notablePauses = pauseSpans
    .slice()
    .sort((left, right) => right.durationSeconds - left.durationSeconds)
    .slice(0, 3)
    .map(
      (pauseSpan) =>
        `${formatSeconds(pauseSpan.startSeconds)}-${formatSeconds(pauseSpan.endSeconds)} (${pauseSpan.durationSeconds.toFixed(2)}s)`,
    );

  return `Most notable pauses: ${notablePauses.join(", ")}.`;
}

function formatSeconds(totalSeconds: number) {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
