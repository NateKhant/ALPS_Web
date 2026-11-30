// Shape of a finished test as the browser sends it, and of the scores sent back.
import { z } from "zod";
import { ResponseKey } from "./item-bank";

export const GENDERS = ["female", "male", "non-binary", "prefer-not-to-say"] as const;
export type Gender = (typeof GENDERS)[number];

const shortText = z.string().trim().min(1).max(200);
const count = z.number().int().min(0);
const ms = z.number().min(0);

export const Demographics = z.object({
  age: z.number().int().min(15).max(99),
  gender: z.enum(GENDERS),
  university: shortText,
  major: shortText,
  aiCourse: z.boolean(),
  aiFrequency: z.number().int().min(1).max(5), // 1 Never ... 5 Daily
});

export const PartBResponse = z
  .object({
    response: ResponseKey,
    confidence: z.union([z.literal(0), z.literal(1)]).nullish(), // 1 confident, 0 not confident
    firstResponse: ResponseKey.nullish(),
    changes: count.nullish(),
    visits: count.nullish(),
    timeMs: ms.nullish(),
    flagged: z.boolean().nullish(),
    position: count.nullish(), // 1-based position in this student's test
    optionOrder: z.string().max(3).nullish(), // order options A-C appeared in, e.g. "CAB"
  })
  .refine((r) => r.response === "D" || r.confidence === 0 || r.confidence === 1, {
    message: "missing confidence",
  });

export const Submission = z.object({
  demographics: Demographics,
  partA: z.record(z.string(), z.number().int().min(1).max(5)),
  partAOrder: z.array(z.string()).nullish(),
  partB: z.record(z.string(), PartBResponse),
  timing: z
    .object({
      clientStartedAt: z.string().nullish(),
      infoMs: z.number().nullish(),
      partAMs: z.number().nullish(),
      partBMs: z.number().nullish(),
      totalMs: z.number().nullish(),
      hiddenMs: z.number().nullish(),
      tabLeaves: z.number().nullish(),
    })
    .nullish(),
  device: z
    .object({ screenW: z.number().nullish(), screenH: z.number().nullish(), touch: z.boolean().nullish() })
    .nullish(),
});
export type Submission = z.infer<typeof Submission>;
export type SubmissionInput = z.input<typeof Submission>;

export const Scores = z.object({
  constructs: z.array(z.object({ code: z.string(), name: z.string(), score: z.number(), max: z.number() })),
  total: z.number(),
  max: z.number(),
});
export type Scores = z.infer<typeof Scores>;
