import { UploadForm } from "@/components/upload-form";

export default function Home() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(251,191,36,0.12),_transparent_30%),linear-gradient(180deg,_#0c0a09_0%,_#111827_100%)] px-6 py-16 text-stone-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="space-y-4">
          <p className="text-sm uppercase tracking-[0.3em] text-amber-300">
            Oratory Coach
          </p>
          <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Upload a speech video and get evidence-bound delivery feedback that
            reads like a judge and a coach.
          </h1>
          <p className="max-w-3xl text-base leading-7 text-stone-300 sm:text-lg">
            The first milestone keeps everything local-first and transparent:
            upload a video, validate it on the server, run a mocked delivery
            analysis pipeline, and render the exact JSON contract we’ll keep as
            the real media and LLM pipeline comes online.
          </p>
        </div>

        <UploadForm />
      </div>
    </main>
  );
}
