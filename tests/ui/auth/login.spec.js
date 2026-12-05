import { expect, test } from '../../../fixtures/ui.js';
import {
  LOGIN_ROLES,
  NEGATIVE_LOGIN_CASES,
  UNAUTHENTICATED_REDIRECT_CASES,
} from '../../../data/ui/ui-cases.js';
import { getCredentials } from '../../../utils/env.js';

test.describe('Login and logout', () => {
  // Login tests use `app` (anonymous page, NOT stored auth state).
  for (const role of LOGIN_ROLES) {
    test(`UI-01 ${role} logs in and lands on the dashboard @smoke`, async ({
      app,
      builtInUsers,
    }) => {
      const creds = getCredentials(role);
      await app.login.goto();
      await app.login.login(creds.username, creds.password);
      await app.dashboard.expectLoaded(builtInUsers[role].fullname);
      await expect(app.page.getByRole('heading', { name: 'Timeline' })).toBeVisible();
      await expect(app.page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
    });
  }

  for (const testCase of NEGATIVE_LOGIN_CASES) {
    test(`UI-02 login fails for ${testCase.label} @negative`, async ({ app }) => {
      await app.login.goto();
      await app.login.login(testCase.username, testCase.password);
      await app.login.expectLoginError(testCase.expectedError);
    });
  }

  test('UI-03 logging out ends the session and /my/ redirects to login @smoke', async ({
    app,
    factory,
  }) => {
    // Use a throw-away user so logging out never invalidates the shared stored session.
    const throwaway = await factory.user();

    await app.login.goto();
    await app.login.login(throwaway.username, throwaway.password);
    await expect(app.page).toHaveURL(/\/my\//);

    await app.dashboard.userMenu.logout();
    await app.page.goto('/my/');
    await expect(app.page).toHaveURL(/\/login\/index\.php/);
  });

  for (const target of UNAUTHENTICATED_REDIRECT_CASES) {
    test(`UI-03b unauthenticated access to ${target.label} redirects to login @negative`, async ({
      app,
    }) => {
      await app.page.goto(target.path);
      await expect(app.page).toHaveURL(/\/login\/index\.php/);
    });
  }
});
