"use client";

import { useMemo, useState } from "react";
import { AnalysisResults } from "@/components/analysis-results";
import { Field } from "@/components/field";
import type { AnalysisResult } from "@/lib/analysis/schema";
import { formatFileSize } from "@/lib/utils";

type UploadResponse = {
  uploadId: string;
  fileName: string;
  contentType: string;
  size: number;
};

type AnalyzeResponse = {
  uploadId: string;
  analysis: AnalysisResult;
  meta?: {
    mode: "mock" | "live";
    transcriptSource: string;
  };
};

type Stage = "idle" | "uploading" | "analyzing";

const acceptedVideoTypes = "video/mp4,video/quicktime,video/webm";

export function UploadForm() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [event, setEvent] = useState("Original Oratory");
  const [speechSection, setSpeechSection] = useState("full speech");
  const [speakerGoal, setSpeakerGoal] = useState("");
  const [transcript, setTranscript] = useState("");
  const [rubric, setRubric] = useState("");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<UploadResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<AnalyzeResponse["meta"] | null>(
    null,
  );

  const statusLabel = useMemo(() => {
    if (stage === "uploading") {
      return progress > 0
        ? `Uploading video: ${progress}%`
        : "Uploading video...";
    }

    if (stage === "analyzing") {
      return "Running analysis pipeline...";
    }

    return "Ready for upload.";
  }, [progress, stage]);

  async function handleSubmit(eventObject: React.FormEvent<HTMLFormElement>) {
    eventObject.preventDefault();
    setError(null);
    setAnalysis(null);
    setAnalysisMeta(null);

    if (!videoFile) {
      setError("Choose a video file to analyze.");
      return;
    }

    const formData = new FormData();
    formData.set("video", videoFile);
    formData.set("event", event);
    formData.set("speechSection", speechSection);
    formData.set("speakerGoal", speakerGoal);
    formData.set("transcript", transcript);
    formData.set("rubric", rubric);

    try {
      setStage("uploading");
      setProgress(0);
      const uploadResponse = await uploadWithProgress(formData, setProgress);
      setUploadedFile(uploadResponse);

      setStage("analyzing");
      const analyzeResponse = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          uploadId: uploadResponse.uploadId,
          event,
          speechSection,
          speakerGoal,
          transcript,
          rubric,
        }),
      });

      const analyzePayload = (await analyzeResponse.json()) as
        | AnalyzeResponse
        | { error: string };

      if (!analyzeResponse.ok || !("analysis" in analyzePayload)) {
        throw new Error(
          "error" in analyzePayload
            ? analyzePayload.error
            : "Analysis failed unexpectedly.",
        );
      }

      setAnalysis(analyzePayload.analysis);
      setAnalysisMeta(analyzePayload.meta ?? null);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Something went wrong during upload.",
      );
    } finally {
      setStage("idle");
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/20 sm:p-8">
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-2">
            <Field
              htmlFor="video"
              label="Video File"
              hint="Accepted formats: mp4, mov, webm"
            >
              <input
                accept={acceptedVideoTypes}
                className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 file:mr-4 file:rounded-full file:border-0 file:bg-amber-300 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-stone-950"
                id="video"
                name="video"
                onChange={(changeEvent) =>
                  setVideoFile(changeEvent.target.files?.[0] ?? null)
                }
                required
                type="file"
              />
            </Field>

            <Field
              htmlFor="event"
              label="Event Type"
              hint="Defaults to Original Oratory, but you can adapt this for similar speech events."
            >
              <input
                className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 outline-none placeholder:text-stone-500"
                id="event"
                name="event"
                onChange={(changeEvent) => setEvent(changeEvent.target.value)}
                value={event}
              />
            </Field>

            <Field
              htmlFor="speechSection"
              label="Speech Section"
              hint="Helps the rubric weigh expectations for intros, closings, or full rounds."
            >
              <select
                className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 outline-none"
                id="speechSection"
                name="speechSection"
                onChange={(changeEvent) => setSpeechSection(changeEvent.target.value)}
                value={speechSection}
              >
                <option value="intro">Intro</option>
                <option value="full speech">Full speech</option>
                <option value="outro">Outro</option>
              </select>
            </Field>

            <Field
              htmlFor="speakerGoal"
              label="Speaker Goal"
              hint="Optional. Tell the coach what you’re trying to improve."
            >
              <input
                className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 outline-none placeholder:text-stone-500"
                id="speakerGoal"
                name="speakerGoal"
                onChange={(changeEvent) => setSpeakerGoal(changeEvent.target.value)}
                placeholder="Example: sound more intentional and less rushed"
                value={speakerGoal}
              />
            </Field>
          </div>

          <Field
            htmlFor="transcript"
            label="Transcript"
            hint="Optional. Paste a transcript if you already have one. V1 will later fall back to automatic transcription when blank."
          >
            <textarea
              className="min-h-36 rounded-3xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 outline-none placeholder:text-stone-500"
              id="transcript"
              name="transcript"
              onChange={(changeEvent) => setTranscript(changeEvent.target.value)}
              placeholder="Paste transcript text here..."
              value={transcript}
            />
          </Field>

          <Field
            htmlFor="rubric"
            label="Rubric Overrides"
            hint="Optional. Add event-specific judging guidance or coach priorities."
          >
            <textarea
              className="min-h-28 rounded-3xl border border-white/10 bg-black/30 px-4 py-3 text-base text-stone-100 outline-none placeholder:text-stone-500"
              id="rubric"
              name="rubric"
              onChange={(changeEvent) => setRubric(changeEvent.target.value)}
              placeholder="Example: emphasize storytelling control and audience connection"
              value={rubric}
            />
          </Field>

          <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-black/20 p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-400">
                  Pipeline Status
                </p>
                <p className="mt-1 text-base text-stone-200">{statusLabel}</p>
              </div>
              {videoFile ? (
                <p className="text-sm text-stone-400">
                  {videoFile.name} · {formatFileSize(videoFile.size)}
                </p>
              ) : null}
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-300 to-emerald-300 transition-all"
                style={{
                  width:
                    stage === "idle" && analysis
                      ? "100%"
                      : `${Math.max(progress, stage === "analyzing" ? 90 : 6)}%`,
                }}
              />
            </div>

            <button
              className="inline-flex w-full items-center justify-center rounded-full bg-amber-300 px-5 py-3 text-base font-semibold text-stone-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-stone-500 disabled:text-stone-200"
              disabled={stage !== "idle"}
              type="submit"
            >
              {stage === "idle" ? "Upload And Analyze" : "Working..."}
            </button>
          </div>

          {uploadedFile ? (
            <p className="text-sm text-stone-400">
              Uploaded: {uploadedFile.fileName} ({uploadedFile.contentType})
            </p>
          ) : null}

          {error ? (
            <div className="rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">
              {error}
            </div>
          ) : null}
        </form>
      </section>

      {analysis ? <AnalysisResults analysis={analysis} /> : null}
      {analysisMeta ? (
        <section className="rounded-3xl border border-white/10 bg-black/20 px-5 py-4 text-sm text-stone-300">
          Analysis mode:{" "}
          <span className="font-semibold text-stone-100">
            {analysisMeta.mode}
          </span>
          {" · "}Transcript source:{" "}
          <span className="font-semibold text-stone-100">
            {analysisMeta.transcriptSource}
          </span>
          {" · "}Temporary upload files are deleted after analysis completes.
        </section>
      ) : null}
    </div>
  );
}

function uploadWithProgress(
  formData: FormData,
  onProgress: (progress: number) => void,
) {
  return new Promise<UploadResponse>((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open("POST", "/api/upload");
    request.responseType = "json";

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    request.addEventListener("load", () => {
      const payload = request.response as UploadResponse | { error?: string } | null;

      if (request.status >= 200 && request.status < 300 && payload) {
        resolve(payload as UploadResponse);
        return;
      }

      reject(
        new Error(
          payload && typeof payload === "object" && "error" in payload && payload.error
            ? payload.error
            : "Upload failed unexpectedly.",
        ),
      );
    });

    request.addEventListener("error", () => {
      reject(new Error("The upload request failed before the server responded."));
    });

    request.send(formData);
  });
}
