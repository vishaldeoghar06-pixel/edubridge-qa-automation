import { App } from '../pages/App.js';
import { authStatePath } from '../utils/sandbox.js';
import { expect, test as apiTest } from './api.js';

/**
 * @typedef {{
 *   app: App,
 *   asAdmin: App,
 *   asTeacher: App,
 *   asStudent: App,
 *   newAnonymousApp: () => Promise<App>,
 * }} UiTestFixtures
 */

/**
 * UI Playwright fixtures extending the API/data base with page objects and role sessions.
 */
export const test = apiTest.extend(
  /**
   * @type {import('@playwright/test').Fixtures<
   *   UiTestFixtures,
   *   {},
   *   import('@playwright/test').PlaywrightTestArgs &
   *     import('@playwright/test').PlaywrightTestOptions &
   *     import('./api.js').ApiTestFixtures,
   *   import('@playwright/test').PlaywrightWorkerArgs &
   *     import('@playwright/test').PlaywrightWorkerOptions &
   *     import('./api.js').ApiWorkerFixtures
   * >}
   */
  ({
    /** Page objects bound to the default anonymous Playwright page (used by login tests). */
    app: async ({ page }, use) => {
      await use(new App(page));
    },

    /** Authenticated page objects for the admin role using saved storageState. */
    asAdmin: async ({ browser }, use) => {
      const context = await browser.newContext({ storageState: authStatePath('admin') });
      const page = await context.newPage();
      try {
        await use(new App(page));
      } finally {
        await context.close();
      }
    },

    /** Authenticated page objects for the teacher role using saved storageState. */
    asTeacher: async ({ browser }, use) => {
      const context = await browser.newContext({ storageState: authStatePath('teacher') });
      const page = await context.newPage();
      try {
        await use(new App(page));
      } finally {
        await context.close();
      }
    },

    /** Authenticated page objects for the student role using saved storageState. */
    asStudent: async ({ browser }, use) => {
      const context = await browser.newContext({ storageState: authStatePath('student') });
      const page = await context.newPage();
      try {
        await use(new App(page));
      } finally {
        await context.close();
      }
    },

    /** Create a fresh anonymous App context (useful for throw-away users in multi-role tests). */
    newAnonymousApp: async ({ browser }, use) => {
      const contexts = [];
      await use(async () => {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        return new App(page);
      });
      for (const context of contexts) {
        await context.close();
      }
    },
  }),
);

export { expect };
