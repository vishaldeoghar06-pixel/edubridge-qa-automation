import { test as base, expect } from '@playwright/test';
import { createAssistantApp } from '../ai/assistant/app.js';
import { AskResponseSchema, COURSE_ID } from '../ai/contract.js';
import { env } from '../utils/env.js';

/**
 * @typedef {{
 *   askAssistant: (question: string, options?: { sessionId?: string, courseId?: string }) => Promise<{
 *     answer: string,
 *     citations: Array<{ lessonId: string, quote: string }>,
 *     refused: boolean,
 *     durationMs: number,
 *   }>,
 *   rawAsk: (payload: Record<string, unknown>) => Promise<{ status: number, body: any, durationMs: number }>,
 * }} AiTestFixtures
 *
 * @typedef {{
 *   assistantUrl: string,
 * }} AiWorkerFixtures
 */

export const test = base.extend(
  /**
   * @type {import('@playwright/test').Fixtures<
   *   AiTestFixtures,
   *   AiWorkerFixtures,
   *   import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
   *   import('@playwright/test').PlaywrightWorkerArgs & import('@playwright/test').PlaywrightWorkerOptions
   * >}
   */
  ({
    /** Start one isolated assistant HTTP server per worker on a free port. */
    assistantUrl: [
      async ({ playwright }, use) => {
        void playwright;
        if (env.AI_BASE_URL) {
          await use(env.AI_BASE_URL.replace(/\/+$/, ''));
          return;
        }
        const app = createAssistantApp();
        const server = await new Promise((resolve) => {
          const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
        });
        const address = server.address();
        const url = `http://127.0.0.1:${address.port}`;
        try {
          await use(url);
        } finally {
          await new Promise((resolve) => server.close(resolve));
        }
      },
      { scope: 'worker' },
    ],

    rawAsk: async ({ request, assistantUrl }, use) => {
      await use(async (payload) => {
        const started = Date.now();
        const response = await request.post(`${assistantUrl}/ask`, { data: payload });
        const durationMs = Date.now() - started;
        const body = await response.json();
        return { status: response.status(), body, durationMs };
      });
    },

    askAssistant: async ({ rawAsk }, use) => {
      await use(async (question, options = {}) => {
        const { status, body, durationMs } = await rawAsk({
          question,
          courseId: options.courseId ?? COURSE_ID,
          ...(options.sessionId ? { sessionId: options.sessionId } : {}),
        });
        expect(status).toBe(200);
        expect(durationMs).toBeLessThanOrEqual(env.AI_LATENCY_BUDGET_MS);
        const parsed = AskResponseSchema.parse(body);
        return {
          answer: parsed.answer ?? '',
          citations: (parsed.citations ?? []).map((c) => ({
            lessonId: c.lessonId ?? '',
            quote: c.quote ?? '',
          })),
          refused: Boolean(parsed.refused),
          durationMs,
        };
      });
    },
  }),
);

export { expect };
