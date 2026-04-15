import type { AnalysisResult } from "@/lib/analysis/schema";

const categoryLabels: Record<keyof AnalysisResult["category_scores"], string> = {
  clarity: "Clarity",
  volume: "Volume",
  pacing: "Pacing",
  tone: "Tone",
  pauses: "Pauses",
  posture_and_eye_contact: "Posture and Eye Contact",
  facial_expressions: "Facial Expressions",
};

type AnalysisResultsProps = {
  analysis: AnalysisResult;
};

type TimestampedMoment = AnalysisResult["strongest_moments"][number];

export function AnalysisResults({ analysis }: AnalysisResultsProps) {
  const transcriptSegments = [...(analysis.transcript_segments ?? [])].sort(
    (left, right) => left.startSeconds - right.startSeconds,
  );
  const transcriptText = analysis.transcript_text?.trim();

  return (
    <section className="space-y-8 rounded-[2rem] border border-emerald-200/10 bg-[#111716] p-6 text-stone-100 shadow-2xl shadow-black/20 sm:p-8">
      <div className="space-y-3">
        <p className="text-sm uppercase tracking-[0.28em] text-emerald-300">
          Analysis Ready
        </p>
        <div>
          <h2 className="text-2xl font-semibold text-stone-50">Judge Overview</h2>
          <p className="mt-3 text-base leading-7 text-stone-300">
            {analysis.judge_overview}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-stone-50">Category Scores</h3>
        <div className="grid gap-4 lg:grid-cols-2">
          {Object.entries(analysis.category_scores).map(([categoryKey, category]) => (
            <article
              className="rounded-3xl border border-white/10 bg-white/[0.03] p-5"
              key={categoryKey}
            >
              <div className="flex items-start justify-between gap-3">
                <h4 className="text-lg font-semibold text-stone-50">
                  {
                    categoryLabels[
                      categoryKey as keyof AnalysisResult["category_scores"]
                    ]
                  }
                </h4>
                <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-sm font-semibold text-emerald-200">
                  {category.score}/10
                </span>
              </div>

              <p className="mt-3 text-sm leading-6 text-stone-300">
                {category.why_this_score}
              </p>

              <div className="mt-4 space-y-2">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-400">
                  Specific Moments
                </p>
                {category.specific_moments.map((moment) => (
                  <TimestampedMomentCard
                    key={`${categoryKey}-${moment.timestamp}-${moment.comment}`}
                    moment={moment}
                  />
                ))}
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-400">
                  How To Improve
                </p>
                <ul className="space-y-2 text-sm leading-6 text-stone-300">
                  {category.how_to_improve.map((item) => (
                    <li key={`${categoryKey}-${item}`}>• {item}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-semibold text-stone-50">Strongest Moments</h3>
          <div className="mt-4 space-y-3">
            {analysis.strongest_moments.map((moment) => (
              <TimestampedMomentCard
                key={`${moment.timestamp}-${moment.comment}`}
                moment={moment}
              />
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-semibold text-stone-50">Highest-Return Fixes</h3>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-stone-300">
            {analysis.highest_return_fixes.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </section>
      </div>

      {transcriptSegments.length > 0 ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-semibold text-stone-50">Transcript</h3>
          <p className="mt-2 text-sm leading-6 text-stone-400">
            Timestamped segments shown in transcript order.
          </p>
          <ol className="mt-4 space-y-3">
            {transcriptSegments.map((segment) => (
              <li
                className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3"
                key={segment.id}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
                  {formatTranscriptSegmentTimestamp(
                    segment.startSeconds,
                    segment.endSeconds,
                  )}
                </p>
                <p className="mt-1 text-sm leading-6 text-stone-300">
                  {segment.text}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : transcriptText ? (
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xl font-semibold text-stone-50">Transcript</h3>
          <p className="mt-2 text-sm leading-6 text-stone-400">
            Timing was unavailable for this transcript response, so the full
            transcript is shown without timestamps.
          </p>
          <div className="mt-4 rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
            <p className="whitespace-pre-wrap text-sm leading-6 text-stone-300">
              {transcriptText}
            </p>
          </div>
        </section>
      ) : null}

      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h3 className="text-xl font-semibold text-stone-50">Coach View</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <CoachList
            items={analysis.coach_view.natural_strengths}
            title="Natural Strengths"
          />
          <CoachList items={analysis.coach_view.default_habits} title="Default Habits" />
          <CoachList items={analysis.coach_view.main_limiters} title="Main Limiters" />
          <CoachList items={analysis.coach_view.drills} title="Drills" />
        </div>
      </section>

      <section className="rounded-3xl border border-amber-300/20 bg-amber-300/5 p-5">
        <h3 className="text-xl font-semibold text-stone-50">Ballot Comment</h3>
        <p className="mt-3 text-base leading-7 text-stone-300">
          {analysis.ballot_comment}
        </p>
      </section>

      <details className="rounded-3xl border border-white/10 bg-black/20 p-5">
        <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.18em] text-stone-300">
          Raw JSON
        </summary>
        <pre className="mt-4 overflow-x-auto text-xs leading-6 text-stone-300">
          {JSON.stringify(analysis, null, 2)}
        </pre>
      </details>
    </section>
  );
}

function TimestampedMomentCard({ moment }: { moment: TimestampedMoment }) {
  const alignedTranscriptSegments = [...(moment.aligned_transcript_segments ?? [])].sort(
    (left, right) => left.startSeconds - right.startSeconds,
  );
  const displayTimestamp = getMomentDisplayTimestamp(moment, alignedTranscriptSegments);

  return (
    <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-200">
        {displayTimestamp}
      </p>
      <p className="mt-1 text-sm text-stone-300">{moment.comment}</p>
      {alignedTranscriptSegments.length ? (
        <div className="mt-3 space-y-2 border-t border-white/8 pt-3">
          <div className="space-y-2">
            {alignedTranscriptSegments.map((segment) => (
              <div
                className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2"
                key={segment.id}
              >
                <p className="text-sm leading-6 text-stone-300">
                  {segment.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function formatTranscriptSegmentTimestamp(startSeconds: number, endSeconds: number) {
  return `${formatTranscriptTimestamp(startSeconds)}-${formatTranscriptTimestamp(endSeconds)}`;
}

function getMomentDisplayTimestamp(
  moment: TimestampedMoment,
  alignedTranscriptSegments: NonNullable<TimestampedMoment["aligned_transcript_segments"]>,
) {
  if (alignedTranscriptSegments.length === 0) {
    return moment.timestamp;
  }

  return formatTranscriptSegmentTimestamp(
    alignedTranscriptSegments[0]!.startSeconds,
    alignedTranscriptSegments[alignedTranscriptSegments.length - 1]!.endSeconds,
  );
}

function formatTranscriptTimestamp(totalSeconds: number) {
  const roundedSeconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(roundedSeconds / 60);
  const seconds = roundedSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function CoachList({ items, title }: { items: string[]; title: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-black/20 p-4">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-400">
        {title}
      </p>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-stone-300">
        {items.map((item) => (
          <li key={`${title}-${item}`}>• {item}</li>
        ))}
      </ul>
    </div>
  );
}
