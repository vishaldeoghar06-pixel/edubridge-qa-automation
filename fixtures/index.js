import { test as base, expect } from '@playwright/test';
import { MoodleClient } from '../api/moodle-client.js';
import { MoodleApi } from '../api/moodle-api.js';
import { MoodleInvalidTokenError } from '../api/errors.js';
import { App } from '../pages/app.js';
import { registerOverlayHandlers } from '../components/overlays.js';
import { TestDataFactory } from '../data/factory.js';
import { ActivitySeeder } from '../data/activity-seeder.js';
import { credentialsFor, env } from '../utils/env.js';
import { requireProvisionState, SandboxResetError, storageStatePath } from '../utils/sandbox.js';

export const MOBILE_SERVICE = 'moodle_mobile_app';

async function appFor(page) {
  await registerOverlayHandlers(page);
  return new App(page);
}

async function roleApp(browser, baseURL, role) {
  const context = await browser.newContext({ storageState: storageStatePath(role), baseURL });
  return { context, app: await appFor(await context.newPage()) };
}

function adminApiOn(request) {
  const { adminToken } = requireProvisionState();
  return new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, adminToken));
}

/**
 * @typedef {import('../api/schemas/moodle.js').MoodleUserT} MoodleUser
 * @typedef {'admin'|'teacher'|'student'} Role
 *
 * @typedef {object} WorkerFixtures
 * @property {MoodleApi} workerApi  Admin API client shared by all tests in a worker (README: fixture scopes)
 * @property {Record<Role, MoodleUser>} builtInUsers  Built-in admin/teacher/student accounts, resolved once per worker
 *
 * @typedef {object} TestFixtures
 * @property {MoodleApi} api  Admin API client on this test's own `request` fixture
 * @property {MoodleApi} studentApi  Student token from /login/token.php?service=moodle_mobile_app
 * @property {TestDataFactory} factory
 * @property {ActivitySeeder} seeder
 * @property {App} app  Page objects bound to the default, logged-out `page`
 * @property {App} asAdmin
 * @property {App} asTeacher
 * @property {App} asStudent
 * @property {() => Promise<App>} newAnonymousApp  Extra logged-out context (e.g. for a user the test created)
 */

/**
 * @type {import('@playwright/test').Fixtures<TestFixtures, WorkerFixtures,
 *   import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
 *   import('@playwright/test').PlaywrightWorkerArgs & import('@playwright/test').PlaywrightWorkerOptions>}
 */
const fixtures = {
  // ---------------------------------------------------------------- worker scope
  workerApi: [
    async ({ playwright }, use) => {
      const request = await playwright.request.newContext();
      const api = adminApiOn(request);
      try {
        await api.siteInfo();
      } catch (error) {
        // The token was valid when provisioning wrote it; if it is rejected now the site was reset.
        if (error instanceof MoodleInvalidTokenError) {
          throw new SandboxResetError(
            `admin token from provisioning (${requireProvisionState().provisionedAt}) is rejected`,
          );
        }
        throw error;
      }
      await use(api);
      await request.dispose();
    },
    { scope: 'worker' },
  ],
  builtInUsers: [
    async ({ workerApi }, use) => {
      const roles = ['admin', 'teacher', 'student'];
      const entries = await Promise.all(
        roles.map(async (role) => {
          const user = await workerApi.getUserByUsername(credentialsFor(role).username);
          if (!user)
            throw new Error(`Built-in ${role} account not found - is this a Moodle sandbox?`);
          return [role, user];
        }),
      );
      await use(Object.fromEntries(entries));
    },
    { scope: 'worker' },
  ],
  // ---------------------------------------------------------------- test scope
  api: async ({ request }, use) => {
    await use(adminApiOn(request));
  },
  studentApi: async ({ request }, use) => {
    const { username, password } = credentialsFor('student');
    const token = await MoodleClient.requestToken(
      request,
      env.MOODLE_BASE_URL,
      username,
      password,
      MOBILE_SERVICE,
    );
    await use(new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, token)));
  },
  factory: async ({ api }, use, testInfo) => {
    const factory = new TestDataFactory(api, testInfo.workerIndex);
    await use(factory);
    const problems = await factory.cleanup();
    if (problems.length) {
      // Cleanup problems never turn a passing test red; they are reported and the
      // cleanup-verify teardown sweeps anything that was left behind.
      testInfo.annotations.push({ type: 'cleanup-warning', description: problems.join('\n') });
    }
  },
  app: async ({ page }, use) => {
    await use(await appFor(page));
  },
  asAdmin: async ({ browser, baseURL }, use) => {
    const { context, app } = await roleApp(browser, baseURL, 'admin');
    await use(app);
    await context.close();
  },
  asTeacher: async ({ browser, baseURL }, use) => {
    const { context, app } = await roleApp(browser, baseURL, 'teacher');
    await use(app);
    await context.close();
  },
  asStudent: async ({ browser, baseURL }, use) => {
    const { context, app } = await roleApp(browser, baseURL, 'student');
    await use(app);
    await context.close();
  },
  seeder: async ({ asAdmin, api }, use) => {
    await use(new ActivitySeeder(asAdmin, api));
  },
  newAnonymousApp: async ({ browser, baseURL }, use) => {
    const contexts = [];
    await use(async () => {
      const context = await browser.newContext({
        baseURL,
        storageState: { cookies: [], origins: [] },
      });
      contexts.push(context);
      return appFor(await context.newPage());
    });
    await Promise.all(contexts.map((c) => c.close()));
  },
};

export const test = base.extend(fixtures);
export { expect };
