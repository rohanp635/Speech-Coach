import { z } from "zod";
import { transcriptSegmentSchema } from "@/lib/analysis/transcript-schema";

const timestampedCommentSchema = z.object({
  timestamp: z.string().min(1),
  comment: z.string().min(1),
  aligned_transcript_segments: z.array(transcriptSegmentSchema).optional(),
});

const categoryScoreSchema = z.object({
  score: z.number().min(0).max(10),
  why_this_score: z.string().min(1),
  specific_moments: z.array(timestampedCommentSchema),
  how_to_improve: z.array(z.string().min(1)),
});

export const analysisResultSchema = z.object({
  judge_overview: z.string().min(1),
  transcript_segments: z.array(transcriptSegmentSchema).optional(),
  transcript_text: z.string().min(1).optional(),
  category_scores: z.object({
    clarity: categoryScoreSchema,
    volume: categoryScoreSchema,
    pacing: categoryScoreSchema,
    tone: categoryScoreSchema,
    pauses: categoryScoreSchema,
    posture_and_eye_contact: categoryScoreSchema,
    facial_expressions: categoryScoreSchema,
  }),
  strongest_moments: z.array(timestampedCommentSchema),
  highest_return_fixes: z.array(z.string().min(1)).min(1),
  coach_view: z.object({
    natural_strengths: z.array(z.string().min(1)),
    default_habits: z.array(z.string().min(1)),
    main_limiters: z.array(z.string().min(1)),
    drills: z.array(z.string().min(1)),
  }),
  ballot_comment: z.string().min(1),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
