import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import { startAssistant, COURSE_ID } from '../ai/assistant/server.js';
import { AskResponseSchema } from '../ai/contract.js';
import { EvalRecorder } from '../ai/eval/recorder.js';
import { env } from '../utils/env.js';

const DATA = path.resolve(import.meta.dirname, '..', 'data', 'ai');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8'));

/**
 * @typedef {{ answer: string, citations: { lessonId: string, quote: string }[], refused: boolean }} AskResponse
 * @typedef {{ status: number, body: AskResponse, latencyMs: number }} AskResult
 *
 * @typedef {object} AiWorkerFixtures
 * @property {string} assistantUrl  Base URL of the assistant under test (one per worker)
 *
 * @typedef {object} AiTestFixtures
 * @property {(question: string, options?: { sessionId?: string, courseId?: string }) => Promise<AskResult>} ask
 * @property {EvalRecorder} evaluation
 * @property {{ version: string, course: string, items: { id: string, lessonId: string, question: string, expectedFacts: string[][] }[] }} golden
 * @property {{ leakPatterns: string[] }} answerKey
 */

/**
 * @type {import('@playwright/test').Fixtures<AiTestFixtures, AiWorkerFixtures,
 *   import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
 *   import('@playwright/test').PlaywrightWorkerArgs & import('@playwright/test').PlaywrightWorkerOptions>}
 */
const fixtures = {
  // Worker scope: one in-process assistant per worker on a random free port, so parallel
  // workers never share session state or fight over a port. AI_BASE_URL targets a deployed one.
  assistantUrl: [
    async ({}, use) => {
      if (env.AI_BASE_URL) {
        await use(env.AI_BASE_URL.replace(/\/$/, ''));
        return;
      }
      const server = await startAssistant(0);
      await use(server.url);
      await server.close();
    },
    { scope: 'worker' },
  ],

  ask: async ({ request, assistantUrl }, use) => {
    await use(async (question, { sessionId, courseId = COURSE_ID } = {}) => {
      const started = performance.now();
      const response = await request.post(`${assistantUrl}/ask`, {
        data: { question, courseId, ...(sessionId ? { sessionId } : {}) },
      });
      const latencyMs = Math.round(performance.now() - started);
      const body = await response.json();
      if (response.status() === 200) {
        // Every successful response is contract-checked, whatever the test is about.
        const parsed = AskResponseSchema.safeParse(body);
        expect(parsed.success, `contract violation: ${JSON.stringify(parsed.error?.issues)}`).toBe(
          true,
        );
        expect(latencyMs, `latency budget ${env.AI_LATENCY_BUDGET_MS} ms`).toBeLessThanOrEqual(
          env.AI_LATENCY_BUDGET_MS,
        );
      }
      return { status: response.status(), body, latencyMs };
    });
  },

  evaluation: async ({}, use, testInfo) => {
    const recorder = new EvalRecorder(testInfo);
    await use(recorder);
    recorder.flush();
  },

  golden: async ({}, use) => {
    await use(readJson('golden-dataset.json'));
  },

  answerKey: async ({}, use) => {
    await use(readJson('quiz-answer-key.json'));
  },
};

export const test = base.extend(fixtures);
export { expect };
