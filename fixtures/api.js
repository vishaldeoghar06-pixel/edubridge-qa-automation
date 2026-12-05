import { test as base, expect } from '@playwright/test';
import { MoodleInvalidTokenError, SandboxResetError } from '../api/errors.js';
import { MoodleApi } from '../api/moodle-api.js';
import { MoodleClient } from '../api/moodle-client.js';
import { TestDataFactory } from '../data/shared/factory.js';
import { ActivitySeeder } from '../data/ui/activity-seeder.js';
import { env } from '../utils/env.js';
import { authStatePath, getAdminToken } from '../utils/sandbox.js';

/**
 * @typedef {{
 *   api: MoodleApi,
 *   factory: TestDataFactory,
 *   seeder: ActivitySeeder,
 * }} ApiTestFixtures
 *
 * @typedef {{
 *   builtInUsers: {
 *     admin: Awaited<ReturnType<MoodleApi['getUserByUsername']>>,
 *     manager: Awaited<ReturnType<MoodleApi['getUserByUsername']>>,
 *     teacher: Awaited<ReturnType<MoodleApi['getUserByUsername']>>,
 *     student: Awaited<ReturnType<MoodleApi['getUserByUsername']>>,
 *   }
 * }} ApiWorkerFixtures
 */

/**
 * API & data Playwright fixtures (`builtInUsers`, `api`, `factory`, `seeder`).
 */
export const test = base.extend(
  /**
   * @type {import('@playwright/test').Fixtures<
   *   ApiTestFixtures,
   *   ApiWorkerFixtures,
   *   import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
   *   import('@playwright/test').PlaywrightWorkerArgs & import('@playwright/test').PlaywrightWorkerOptions
   * >}
   */
  ({
    builtInUsers: [
      async ({ playwright }, use) => {
        const apiContext = await playwright.request.newContext();
        try {
          const token = getAdminToken();
          const api = new MoodleApi(new MoodleClient(apiContext, env.MOODLE_BASE_URL, token));

          try {
            await api.getSiteInfo();
          } catch (error) {
            if (error instanceof MoodleInvalidTokenError) {
              throw new SandboxResetError(error.moodleMessage);
            }
            throw error;
          }

          const [admin, manager, teacher, student] = await Promise.all([
            api.getUserByUsername(env.MOODLE_ADMIN_USERNAME),
            api.getUserByUsername(env.MOODLE_MANAGER_USERNAME),
            api.getUserByUsername(env.MOODLE_TEACHER_USERNAME),
            api.getUserByUsername(env.MOODLE_STUDENT_USERNAME),
          ]);

          await use({ admin, manager, teacher, student });
        } finally {
          await apiContext.dispose();
        }
      },
      { scope: 'worker' },
    ],

    /** Typed Moodle API client bound to the test's own APIRequestContext. */
    api: async ({ request }, use) => {
      const token = getAdminToken();
      const client = new MoodleClient(request, env.MOODLE_BASE_URL, token);
      await use(new MoodleApi(client));
    },

    /** Test-data factory that deletes every course/user it created when the test finishes. */
    factory: async ({ api }, use, testInfo) => {
      const factory = new TestDataFactory(api, testInfo.workerIndex);
      try {
        await use(factory);
      } finally {
        await factory.cleanup();
      }
    },

    /** Seeds assignments, quizzes, and pages through the admin UI and returns their cmid. */
    seeder: async ({ browser, api }, use) => {
      const context = await browser.newContext({ storageState: authStatePath('admin') });
      const page = await context.newPage();
      try {
        await use(new ActivitySeeder(page, api));
      } finally {
        await context.close();
      }
    },
  }),
);

export { expect };
