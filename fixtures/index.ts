import {
  test as base,
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';
import { MoodleClient } from '../api/moodle-client';
import { MoodleApi } from '../api/moodle-api';
import { MoodleInvalidTokenError } from '../api/errors';
import type { MoodleUser } from '../api/schemas/moodle';
import { App } from '../pages/app';
import { registerOverlayHandlers } from '../components/overlays';
import { TestDataFactory } from '../data/factory';
import { ActivitySeeder } from '../data/activity-seeder';
import { credentialsFor, env, type Role } from '../utils/env';
import { requireProvisionState, SandboxResetError, storageStatePath } from '../utils/sandbox';

export const MOBILE_SERVICE = 'moodle_mobile_app';

interface WorkerFixtures {
  /** Admin API client shared by all tests in a worker (see README: fixture scopes). */
  workerApi: MoodleApi;
  /** The built-in admin/teacher/student accounts, resolved once per worker. */
  builtInUsers: Record<Role, MoodleUser>;
}

interface TestFixtures {
  /** Admin API client on this test's own `request` fixture. */
  api: MoodleApi;
  /** Student token from /login/token.php?service=moodle_mobile_app. */
  studentApi: MoodleApi;
  factory: TestDataFactory;
  seeder: ActivitySeeder;
  /** Page objects bound to the default, logged-out `page`. */
  app: App;
  asAdmin: App;
  asTeacher: App;
  asStudent: App;
  /** Opens an extra logged-out browser context (e.g. for a user the test just created). */
  newAnonymousApp: () => Promise<App>;
}

async function appFor(page: Page): Promise<App> {
  await registerOverlayHandlers(page);
  return new App(page);
}

async function roleApp(browser: Browser, baseURL: string | undefined, role: Role) {
  const context = await browser.newContext({ storageState: storageStatePath(role), baseURL });
  return { context, app: await appFor(await context.newPage()) };
}

function adminApiOn(request: APIRequestContext): MoodleApi {
  const { adminToken } = requireProvisionState();
  return new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, adminToken));
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // ---------------------------------------------------------------- worker scope
  workerApi: [
    async ({ playwright }, use) => {
      const request = await playwright.request.newContext();
      const api = adminApiOn(request);
      try {
        await api.siteInfo();
      } catch (error: unknown) {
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
      const roles: Role[] = ['admin', 'teacher', 'student'];
      const entries = await Promise.all(
        roles.map(async (role) => {
          const user = await workerApi.getUserByUsername(credentialsFor(role).username);
          if (!user)
            throw new Error(`Built-in ${role} account not found - is this a Moodle sandbox?`);
          return [role, user] as const;
        }),
      );
      await use(Object.fromEntries(entries) as Record<Role, MoodleUser>);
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
    const contexts: Awaited<ReturnType<Browser['newContext']>>[] = [];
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
});

export { expect };
