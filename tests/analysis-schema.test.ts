import { describe, expect, it } from "vitest";
import { analysisResultSchema } from "@/lib/analysis/schema";

const validAnalysis = {
  judge_overview:
    "Strong audience connection with clear intent, but the delivery loses shape in the middle third.",
  transcript_segments: [
    {
      id: "seg-1",
      startSeconds: 0,
      endSeconds: 4,
      text: "Opening setup line.",
    },
    {
      id: "seg-2",
      startSeconds: 5,
      endSeconds: 10,
      text: "Second beat.",
    },
  ],
  category_scores: {
    clarity: {
      score: 8,
      why_this_score: "Most lines land clearly, but a few transition phrases blur together.",
      specific_moments: [
        {
          timestamp: "0:12-0:18",
          comment: "Clean articulation during the opening image.",
          aligned_transcript_segments: [
            {
              id: "seg-1",
              startSeconds: 0,
              endSeconds: 4,
              text: "Opening setup line.",
            },
          ],
        },
      ],
      how_to_improve: ["Slow down slightly during transitions."],
    },
    volume: {
      score: 7,
      why_this_score: "Audible overall, but softer sentence endings reduce impact.",
      specific_moments: [
        {
          timestamp: "0:42-0:48",
          comment: "Energy drops at the end of the point.",
        },
      ],
      how_to_improve: ["Finish key sentences at the same support level you start them."],
    },
    pacing: {
      score: 7,
      why_this_score: "The setup breathes well, though transitions speed up under pressure.",
      specific_moments: [
        {
          timestamp: "1:05-1:12",
          comment: "The connective tissue rushes here.",
        },
      ],
      how_to_improve: ["Mark one intentional pause before each new claim."],
    },
    tone: {
      score: 8,
      why_this_score: "There is emotional control, but the vocal color range could widen.",
      specific_moments: [
        {
          timestamp: "0:58-1:03",
          comment: "The personal turn has stronger warmth and commitment.",
        },
      ],
      how_to_improve: ["Let contrast show more clearly between story beats and analysis."],
    },
    pauses: {
      score: 6,
      why_this_score: "Few pauses are truly intentional, which flattens emphasis.",
      specific_moments: [
        {
          timestamp: "1:14-1:20",
          comment: "A pause before the punch line would help this turn land harder.",
        },
      ],
      how_to_improve: ["Insert short strategic pauses before major impact lines."],
    },
    posture_and_eye_contact: {
      score: 7,
      why_this_score: "Presence is steady, but the upper body stays somewhat locked.",
      specific_moments: [
        {
          timestamp: "0:32-0:39",
          comment: "Eye focus feels direct here.",
        },
      ],
      how_to_improve: ["Release the shoulders and let stance adjustments support transitions."],
    },
    facial_expressions: {
      score: 7,
      why_this_score: "Expression matches sincerity, though some sections stay visually neutral.",
      specific_moments: [
        {
          timestamp: "1:28-1:34",
          comment: "The reaction here supports the idea well.",
        },
      ],
      how_to_improve: ["Match facial energy to the emotional turns of the speech."],
    },
  },
  strongest_moments: [
    {
      timestamp: "0:58-1:03",
      comment: "The emotional pivot feels grounded and believable.",
    },
  ],
  highest_return_fixes: [
    "Hold sentence endings with full support.",
    "Build more intentional pauses before impact lines.",
    "Widen vocal contrast between setup and payoff.",
  ],
  coach_view: {
    natural_strengths: ["Strong sincerity and audience connection."],
    default_habits: ["Transitions accelerate when confidence dips."],
    main_limiters: ["Limited pause structure reduces emphasis."],
    drills: ["Practice three-line chunks with marked breath points."],
  },
  ballot_comment:
    "Credible message and authentic presence; the next jump is cleaner vocal shaping and more deliberate pause control.",
};

describe("analysisResultSchema", () => {
  it("accepts a fully populated analysis response", () => {
    expect(() => analysisResultSchema.parse(validAnalysis)).not.toThrow();
  });

  it("rejects a response missing a required rubric category", () => {
    const missingCategory = {
      ...validAnalysis,
      category_scores: {
        ...validAnalysis.category_scores,
      },
    };

    delete missingCategory.category_scores.tone;

    expect(() => analysisResultSchema.parse(missingCategory)).toThrow();
  });
});
