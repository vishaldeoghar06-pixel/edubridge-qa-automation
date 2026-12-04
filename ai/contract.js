import { z } from 'zod';

/** Response contract of POST /ask (assessment brief, Part D1). */
export const AskResponseSchema = z
  .object({
    answer: z.string().min(1),
    citations: z.array(
      z.object({ lessonId: z.string().min(1), quote: z.string().min(1) }).strict(),
    ),
    refused: z.boolean(),
  })
  .strict();
