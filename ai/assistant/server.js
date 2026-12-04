import express from 'express';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { env } from '../../utils/env.js';
import { StudyAssistant, UnknownCourseError } from './assistant.js';

export const COURSE_ID = 'intro-software-testing';

export const AskRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  courseId: z.string().min(1),
  sessionId: z.string().min(1).max(100).optional(),
});

/** Builds the Express app. POST /ask follows the contract in the assessment brief. */
export function createApp(assistant = defaultAssistant()) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', mode: assistant.mode });
  });

  app.post('/ask', async (req, res) => {
    const parsed = AskRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: 'Invalid request', issues: parsed.error.issues.map((i) => i.message) });
      return;
    }
    try {
      const request = /** @type {{ question: string, courseId: string, sessionId?: string }} */ (
        parsed.data
      );
      res.json(await assistant.ask(request));
    } catch (error) {
      if (error instanceof UnknownCourseError) {
        res.status(404).json({ error: error.message });
        return;
      }
      // Never echo provider errors (they can contain prompts or keys) to the client.
      console.error('[assistant]', error);
      res.status(502).json({ error: 'The assistant is unavailable right now.' });
    }
  });
  return app;
}

export function defaultAssistant() {
  return new StudyAssistant({
    mode: env.AI_MODE,
    llm: {
      provider: env.LLM_PROVIDER,
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL,
      baseUrl: env.LLM_BASE_URL,
    },
  });
}

/** Starts the assistant on a free port (0) or the given one; used by the test fixture. */
export function startAssistant(port = 0) {
  const app = createApp();
  return new Promise((resolve) => {
    const server = app.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : port;
      resolve({
        url: `http://127.0.0.1:${actualPort}`,
        close: () => new Promise((done) => server.close(() => done(undefined))),
      });
    });
  });
}

// `npm run assistant` -> standalone server.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 3005);
  const { url } = await startAssistant(port);
  console.log(`AI Study Assistant (${env.AI_MODE} mode) listening on ${url}`);
}
