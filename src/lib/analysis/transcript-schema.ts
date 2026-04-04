import { z } from "zod";

export const transcriptSegmentSchema = z.object({
  id: z.string().min(1),
  startSeconds: z.number().min(0),
  endSeconds: z.number().min(0),
  text: z.string().min(1),
});

export const alignedTranscriptSegmentSchema = transcriptSegmentSchema;

