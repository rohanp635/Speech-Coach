import { createReadStream } from "node:fs";
import type OpenAI from "openai";
import type { TranscriptionSegment } from "openai/resources/audio/transcriptions";
import { normalizeTranscriptSegments } from "@/lib/transcript/segments";

export async function transcribeAudioFile(
  client: Pick<OpenAI, "audio">,
  audioPath: string,
  model: string,
) {
  try {
    const verboseTranscript = await client.audio.transcriptions.create({
      file: createReadStream(audioPath),
      model,
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
    });

    return {
      text: verboseTranscript.text,
      segments: verboseTranscript.segments as TranscriptionSegment[] | undefined,
      transcriptSegments: normalizeTranscriptSegments(
        verboseTranscript.segments ?? [],
      ),
      responseFormat: "verbose_json" as const,
    };
  } catch (error) {
    if (!isVerboseJsonUnsupportedError(error)) {
      throw error;
    }

    const jsonTranscript = await client.audio.transcriptions.create({
      file: createReadStream(audioPath),
      model,
      response_format: "json",
    });

    return {
      text: jsonTranscript.text,
      segments: undefined,
      transcriptSegments: undefined,
      responseFormat: "json" as const,
    };
  }
}

function isVerboseJsonUnsupportedError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes("response_format") &&
    error.message.includes("verbose_json") &&
    (error.message.includes("Use 'json' or 'text' instead") ||
      error.message.includes('Use "json" or "text" instead'))
  );
}
