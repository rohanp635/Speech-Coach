import type { AnalysisResult } from "@/lib/analysis/schema";

export function createMockAnalysis(input: {
  event?: string;
  speechSection?: string;
  speakerGoal?: string;
  originalFileName: string;
}): AnalysisResult {
  const sectionLabel = input.speechSection || "full speech";
  const eventLabel = input.event || "Original Oratory";
  const goalLabel =
    input.speakerGoal || "be more deliberate with emphasis and pacing";

  return {
    judge_overview: `This ${sectionLabel} from ${input.originalFileName} shows credible sincerity and good audience awareness, but the delivery would score higher with stronger vocal shaping and more intentional emphasis choices for ${eventLabel}.`,
    category_scores: {
      clarity: {
        score: 8,
        why_this_score:
          "Core ideas stay understandable, though a few transition phrases soften together.",
        specific_moments: [
          {
            timestamp: "0:12-0:20",
            comment: "The opening thought lands with clean articulation and stable support.",
          },
        ],
        how_to_improve: ["Separate transitions more clearly from impact lines."],
      },
      volume: {
        score: 7,
        why_this_score:
          "Audibility is mostly reliable, but sentence endings lose some support.",
        specific_moments: [
          {
            timestamp: "0:41-0:48",
            comment: "The thought stays audible, but the release weakens before the point fully lands.",
          },
        ],
        how_to_improve: ["Finish key sentences with the same support you start with."],
      },
      pacing: {
        score: 7,
        why_this_score:
          "The speech breathes well early, then accelerates through connective material.",
        specific_moments: [
          {
            timestamp: "1:02-1:10",
            comment: "The transition compresses and leaves less room for emphasis.",
          },
        ],
        how_to_improve: ["Add a deliberate beat before each major claim."],
      },
      tone: {
        score: 8,
        why_this_score:
          "The voice carries sincerity, but more variation would create stronger emotional contour.",
        specific_moments: [
          {
            timestamp: "0:55-1:01",
            comment: "The delivery becomes warmer and more specific on the personal turn.",
          },
        ],
        how_to_improve: ["Build sharper contrast between narrative and analytic sections."],
      },
      pauses: {
        score: 6,
        why_this_score:
          "There are too few intentional pauses to frame the biggest lines cleanly.",
        specific_moments: [
          {
            timestamp: "1:15-1:20",
            comment: "A brief pause before the payoff would increase clarity and weight.",
          },
        ],
        how_to_improve: ["Mark intentional pauses before punch lines and thesis restatements."],
      },
      posture_and_eye_contact: {
        score: 7,
        why_this_score:
          "Presence feels steady, but the body language reads a little locked in longer stretches.",
        specific_moments: [
          {
            timestamp: "0:29-0:36",
            comment: "The direct focus supports credibility here.",
          },
        ],
        how_to_improve: ["Let stance and reset moments support changes in thought."],
      },
      facial_expressions: {
        score: 7,
        why_this_score:
          "Expressions align with sincerity, though some beats stay visually neutral.",
        specific_moments: [
          {
            timestamp: "1:24-1:29",
            comment: "The reaction here reinforces the emotional shift well.",
          },
        ],
        how_to_improve: ["Match facial energy more intentionally to emotional turns."],
      },
    },
    strongest_moments: [
      {
        timestamp: "0:55-1:01",
        comment: "The personal turn feels honest and gives the speech its clearest emotional center.",
      },
    ],
    highest_return_fixes: [
      "Hold sentence endings with more vocal support.",
      "Add intentional pauses before impact lines.",
      `Practice contrast drills aimed at helping you ${goalLabel}.`,
    ],
    coach_view: {
      natural_strengths: ["Credible sincerity and stable audience focus."],
      default_habits: ["Transitions speed up when the speech reaches connective material."],
      main_limiters: ["Low pause structure keeps strong ideas from landing at full weight."],
      drills: [
        "Run 30-second chunks while marking one breath and one emphasis target per sentence.",
      ],
    },
    ballot_comment:
      "A persuasive foundation is already present; the next scoring jump comes from more deliberate pacing, cleaner pause structure, and stronger vocal contrast.",
  };
}
