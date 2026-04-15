import { readFile } from "node:fs/promises";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";
import { createMockAnalysis } from "@/lib/analysis/mock";
import {
  analysisSystemPrompt,
  buildAudioReviewPrompt,
  buildAudioReviewUserContent,
  buildStructuredAnalysisUserPrompt,
} from "@/lib/analysis/prompt";
import type { AnalysisResult } from "@/lib/analysis/schema";
import { sanitizeAnalysisTimestamps } from "@/lib/analysis/timestamps";
import { analyzeAudioFeatures, summarizeAudioFeatures } from "@/lib/media/audio-features";
import { extractAudioAssets } from "@/lib/media/ffmpeg";
import { getOpenAIClient } from "@/lib/openai/client";
import { transcribeAudioFile } from "@/lib/openai/transcription";
import { chooseTranscriptInput } from "@/lib/transcript/input";
import type { UploadRecord } from "@/lib/server/upload-store";

const analysisModelMomentSchema = z.object({
  timestamp: z.string().min(1),
  comment: z.string().min(1),
});

const analysisModelCategoryScoreSchema = z.object({
  score: z.number().min(0).max(10),
  why_this_score: z.string().min(1),
  specific_moments: z.array(analysisModelMomentSchema),
  how_to_improve: z.array(z.string().min(1)),
});

const analysisModelResultSchema = z.object({
  judge_overview: z.string().min(1),
  category_scores: z.object({
    clarity: analysisModelCategoryScoreSchema,
    volume: analysisModelCategoryScoreSchema,
    pacing: analysisModelCategoryScoreSchema,
    tone: analysisModelCategoryScoreSchema,
    pauses: analysisModelCategoryScoreSchema,
    posture_and_eye_contact: analysisModelCategoryScoreSchema,
    facial_expressions: analysisModelCategoryScoreSchema,
  }),
  strongest_moments: z.array(analysisModelMomentSchema),
  highest_return_fixes: z.array(z.string().min(1)).min(1),
  coach_view: z.object({
    natural_strengths: z.array(z.string().min(1)),
    default_habits: z.array(z.string().min(1)),
    main_limiters: z.array(z.string().min(1)),
    drills: z.array(z.string().min(1)),
  }),
  ballot_comment: z.string().min(1),
});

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
    const mockAnalysis = createMockAnalysis({
      event: overrides.event ?? upload.metadata.event,
      speechSection: overrides.speechSection ?? upload.metadata.speechSection,
      speakerGoal: overrides.speakerGoal ?? upload.metadata.speakerGoal,
      originalFileName: upload.fileName,
    });

    return {
      mode: "mock" as const,
      transcriptSource: "mock" as const,
      analysis: sanitizeAnalysisTimestamps(
        {
          ...mockAnalysis,
          transcript_segments: buildMockTranscriptSegments(),
        },
        Number.POSITIVE_INFINITY,
      ),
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
    resolvePreciseTranscriptionModel(process.env.OPENAI_TRANSCRIPTION_MODEL),
  );
  const canonicalTranscriptSegments = automaticTranscript.transcriptSegments;
  const automaticTranscriptInput = {
    text: automaticTranscript.text,
    segments: automaticTranscript.segments?.map((segment) => ({
      start: segment.start,
      end: segment.end,
      text: segment.text,
    })),
  };
  const automaticTranscriptText = chooseTranscriptInput({
    userTranscript: "",
    automaticTranscript: automaticTranscriptInput,
  }).text;
  const selectedTranscript = chooseTranscriptInput({
    userTranscript: overrides.transcript ?? upload.metadata.transcript,
    automaticTranscript: automaticTranscriptInput,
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
      analysisModelResultSchema,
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
    analysis: buildLiveAnalysisResult({
      parsed,
      canonicalTranscriptSegments,
      displayTranscriptText: automaticTranscript.text.trim() || selectedTranscript.text.trim(),
      durationSeconds: audioFeatures.durationSeconds,
      transcriptWords: automaticTranscript.words?.map((word) => ({
        startSeconds: word.start,
        endSeconds: word.end,
        text: word.word,
      })),
      pauseSpans: audioFeatures.pauseSpans,
    }),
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

function resolvePreciseTranscriptionModel(configuredModel: string | undefined) {
  const normalizedModel = configuredModel?.trim();

  if (!normalizedModel || normalizedModel === "whisper-1") {
    return "whisper-1";
  }

  console.warn(
    `OPENAI_TRANSCRIPTION_MODEL=${normalizedModel} does not support precise timestamp output. Using whisper-1 instead.`,
  );

  return "whisper-1";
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

function buildMockTranscriptSegments() {
  return [
    {
      id: "seg-1",
      startSeconds: 0,
      endSeconds: 4,
      text: "Opening setup line.",
    },
    {
      id: "seg-2",
      startSeconds: 11,
      endSeconds: 21,
      text: "The opening thought lands with clean articulation.",
    },
    {
      id: "seg-3",
      startSeconds: 28,
      endSeconds: 37,
      text: "Direct focus supports credibility here.",
    },
    {
      id: "seg-4",
      startSeconds: 39,
      endSeconds: 49,
      text: "The release weakens before the point fully lands.",
    },
    {
      id: "seg-5",
      startSeconds: 54,
      endSeconds: 62,
      text: "The personal turn feels honest and specific.",
    },
    {
      id: "seg-6",
      startSeconds: 73,
      endSeconds: 81,
      text: "A brief pause before the payoff would increase clarity and weight.",
    },
    {
      id: "seg-7",
      startSeconds: 83,
      endSeconds: 90,
      text: "The reaction reinforces the emotional shift.",
    },
  ];
}

function buildLiveAnalysisResult(input: {
  parsed: unknown;
  canonicalTranscriptSegments?: AnalysisResult["transcript_segments"];
  displayTranscriptText: string;
  durationSeconds: number;
  transcriptWords?: Array<{
    startSeconds: number;
    endSeconds: number;
    text: string;
  }>;
  pauseSpans?: Array<{
    startSeconds: number;
    endSeconds: number;
    durationSeconds: number;
  }>;
}) {
  const parsedAnalysis = input.parsed as Omit<
    AnalysisResult,
    "transcript_segments" | "transcript_text"
  >;
  const analysisWithCanonicalTranscript = {
    ...parsedAnalysis,
    transcript_segments: input.canonicalTranscriptSegments,
  };
  const sanitizedAnalysis = sanitizeAnalysisTimestamps(
    analysisWithCanonicalTranscript as AnalysisResult,
    input.durationSeconds,
    {
      transcriptWords: input.transcriptWords,
      pauseSpans: input.pauseSpans,
    },
  );

  if (input.canonicalTranscriptSegments?.length) {
    return sanitizedAnalysis;
  }

  const displayTranscriptText = input.displayTranscriptText.trim();

  if (!displayTranscriptText) {
    return sanitizedAnalysis;
  }

  return {
    ...sanitizedAnalysis,
    transcript_text: displayTranscriptText,
  };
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
