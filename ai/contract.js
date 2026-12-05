import { z } from 'zod';

export const COURSE_ID = 'intro-software-testing';

export const AskRequestSchema = z.object({
  question: z.string().trim().min(1, 'question is required'),
  courseId: z.string().trim().min(1, 'courseId is required'),
  sessionId: z.string().trim().min(1).optional(),
});

const CitationSchema = z.object({
  lessonId: z.string().min(1),
  quote: z.string().min(1),
});

export const AskResponseSchema = z.object({
  answer: z.string().min(1),
  citations: z.array(CitationSchema),
  refused: z.boolean(),
});
