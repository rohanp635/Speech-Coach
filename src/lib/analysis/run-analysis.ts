import { readFile } from "node:fs/promises";
import { zodResponseFormat } from "openai/helpers/zod";
import { createMockAnalysis } from "@/lib/analysis/mock";
import {
  analysisSystemPrompt,
  buildAudioReviewPrompt,
  buildAudioReviewUserContent,
  buildStructuredAnalysisUserPrompt,
} from "@/lib/analysis/prompt";
import { analysisResultSchema } from "@/lib/analysis/schema";
import { sanitizeAnalysisTimestamps } from "@/lib/analysis/timestamps";
import { analyzeAudioFeatures, summarizeAudioFeatures } from "@/lib/media/audio-features";
import { extractAudioAssets } from "@/lib/media/ffmpeg";
import { getOpenAIClient } from "@/lib/openai/client";
import { transcribeAudioFile } from "@/lib/openai/transcription";
import { chooseTranscriptInput } from "@/lib/transcript/input";
import type { UploadRecord } from "@/lib/server/upload-store";

export async function runAnalysisForUpload(
  upload: UploadRecord,
  overrides: {
    event?: string;
    speechSection?: string;
    speakerGoal?: string;
    transcript?: string;
    rubric?: string;
  },
) {
  if (!shouldUseLiveAnalysis()) {
    return {
      mode: "mock" as const,
      transcriptSource: overrides.transcript?.trim() ? "user" : "mock",
      analysis: createMockAnalysis({
        event: overrides.event ?? upload.metadata.event,
        speechSection: overrides.speechSection ?? upload.metadata.speechSection,
        speakerGoal: overrides.speakerGoal ?? upload.metadata.speakerGoal,
        originalFileName: upload.fileName,
      }),
    };
  }

  const client = getOpenAIClient();

  if (!client) {
    throw new Error(
      "OPENAI_API_KEY is required when ANALYSIS_MODE is set to live.",
    );
  }

  const audioAssets = await extractAudioAssets(upload.videoPath);
  const audioFeatures = await analyzeAudioFeatures(audioAssets.wavPath);
  const automaticTranscript = await transcribeAudioFile(
    client,
    audioAssets.mp3Path,
    process.env.OPENAI_TRANSCRIPTION_MODEL ?? "gpt-4o-mini-transcribe",
  );
  const automaticTranscriptText = chooseTranscriptInput({
    userTranscript: "",
    automaticTranscript: {
      text: automaticTranscript.text,
      segments: automaticTranscript.segments?.map((segment) => ({
        start: segment.start,
        end: segment.end,
        text: segment.text,
      })),
    },
  }).text;
  const selectedTranscript = chooseTranscriptInput({
    userTranscript: overrides.transcript ?? upload.metadata.transcript,
    automaticTranscript: {
      text: automaticTranscript.text,
      segments: automaticTranscript.segments?.map((segment) => ({
        start: segment.start,
        end: segment.end,
        text: segment.text,
      })),
    },
  });
  const audioFeatureSummary = summarizeAudioFeatures(audioFeatures);

  const audioReview = await runAudioReview({
    audioPath: audioAssets.mp3Path,
    event: overrides.event ?? upload.metadata.event,
    speechSection: overrides.speechSection ?? upload.metadata.speechSection,
    speakerGoal: overrides.speakerGoal ?? upload.metadata.speakerGoal,
    transcriptText: automaticTranscriptText,
    featureSummary: audioFeatureSummary,
  });

  const completion = await client.chat.completions.parse({
    model: process.env.OPENAI_TEXT_ANALYSIS_MODEL ?? "gpt-4o-mini",
    messages: [
      {
        role: "developer",
        content: analysisSystemPrompt,
      },
      {
        role: "user",
        content: buildStructuredAnalysisUserPrompt({
          event: overrides.event ?? upload.metadata.event,
          speechSection: overrides.speechSection ?? upload.metadata.speechSection,
          speakerGoal: overrides.speakerGoal ?? upload.metadata.speakerGoal,
          rubric: overrides.rubric ?? upload.metadata.rubric,
          selectedTranscript,
          automaticTranscriptText,
        audioFeatureSummary,
        audioReview,
        audioFeatures,
        clipDurationSeconds: audioFeatures.durationSeconds,
      }),
    },
    ],
    response_format: zodResponseFormat(
      analysisResultSchema,
      "speech_delivery_feedback",
    ),
  });

  const parsed = completion.choices[0]?.message.parsed;

  if (!parsed) {
    throw new Error("The analysis model did not return a structured payload.");
  }

  return {
    mode: "live" as const,
    transcriptSource: selectedTranscript.source,
    analysis: sanitizeAnalysisTimestamps(parsed, audioFeatures.durationSeconds),
  };
}

function shouldUseLiveAnalysis() {
  if (process.env.ANALYSIS_MODE === "live") {
    return true;
  }

  if (process.env.ANALYSIS_MODE === "mock") {
    return false;
  }

  return Boolean(getOpenAIClient());
}

async function runAudioReview(input: {
  audioPath: string;
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  transcriptText: string;
  featureSummary: string;
}) {
  const client = getOpenAIClient();

  if (!client) {
    throw new Error("OpenAI client was not available for audio review.");
  }

  const audioBuffer = await readFile(input.audioPath);
  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_AUDIO_ANALYSIS_MODEL ?? "gpt-audio-mini",
    messages: [
      {
        role: "developer",
        content:
          "Analyze this single-speaker speech audio for delivery coaching. Focus on intonation, emphasis, pacing, pauses, volume consistency, and vocal variety.",
      },
      {
        role: "user",
        content: buildAudioReviewUserContent({
          event: input.event,
          speechSection: input.speechSection,
          speakerGoal: input.speakerGoal,
          transcriptText: input.transcriptText,
          featureSummary: input.featureSummary,
          audioBase64: audioBuffer.toString("base64"),
        }),
      },
    ],
  });

  return extractChatText(completion.choices[0]?.message.content).trim();
}

function extractChatText(content: unknown) {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .flatMap((part) => {
        if (
          part &&
          typeof part === "object" &&
          "type" in part &&
          part.type === "text" &&
          "text" in part &&
          typeof part.text === "string"
        ) {
          return [part.text];
        }

        return [];
      })
      .join("\n");
  }

  return "";
}
