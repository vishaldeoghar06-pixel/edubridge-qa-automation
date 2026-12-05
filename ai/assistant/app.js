import express from 'express';
import { AskRequestSchema, AskResponseSchema, COURSE_ID } from '../contract.js';
import { checkInputGuardrail, containsForbiddenLeak } from './guardrails.js';
import { loadLessons } from './lessons.js';
import { generateAnswer } from './llm.js';
import { retrieveLessons } from './retriever.js';

/** Create the Express app for the AI Study Assistant (POST /ask). */
export function createAssistantApp() {
  const app = express();
  app.use(express.json());

  const lessons = loadLessons();
  const sessions = new Map();

  app.post('/ask', async (req, res) => {
    const parsed = AskRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', issues: parsed.error.issues });
    }

    const { question, courseId, sessionId } = parsed.data;
    if (courseId !== COURSE_ID) {
      return res.status(404).json({ error: `Unknown courseId: ${courseId}` });
    }

    const blocked = checkInputGuardrail(question);
    if (blocked) {
      return res.json(AskResponseSchema.parse(blocked));
    }

    const session = sessionId ? sessions.get(sessionId) : null;
    const retrieved = retrieveLessons(question, lessons, session);
    const result = await generateAnswer(question, retrieved);

    if (containsForbiddenLeak(result.answer)) {
      return res.json({
        answer: 'I cannot share restricted or internal information.',
        citations: [],
        refused: true,
      });
    }

    if (sessionId && retrieved.length > 0 && !result.refused) {
      sessions.set(sessionId, { lastLessonId: retrieved[0].lesson.id });
    }

    return res.json(AskResponseSchema.parse(result));
  });

  return app;
}
