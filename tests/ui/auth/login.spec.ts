import { test } from '../../../fixtures';
import { credentialsFor, type Role } from '../../../utils/env';
import { NEGATIVE_LOGIN_CASES } from '../../../data/ui-cases';

/**
 * Login itself is under test here, so these tests use the plain logged-out `page` and never the
 * stored per-role sessions.
 */
test.describe('Login and logout', { tag: ['@regression'] }, () => {
  const roles: Role[] = ['admin', 'teacher', 'student'];

  for (const role of roles) {
    test(
      `UI-01 ${role} logs in and lands on the dashboard with their own name`,
      { tag: ['@smoke'] },
      async ({ app, builtInUsers }) => {
        const expected = builtInUsers[role];

        await app.login.goto();
        await app.login.loginAndWaitForDashboard(credentialsFor(role));
        await app.dashboard.expectGreets(expected.firstname);

        await app.dashboard.userMenu.goToProfile();
        await app.profile.expectFullName(expected.fullname);
      },
    );
  }

  for (const scenario of NEGATIVE_LOGIN_CASES) {
    test(
      `UI-02 login is rejected for ${scenario.kind}`,
      { tag: ['@negative'] },
      async ({ app, factory }) => {
        const user = await factory.user();

        await app.login.goto();
        await app.login.login(scenario.credentials(user));

        await app.login.expectError(scenario.expectedError);
      },
    );
  }

  test(
    'UI-03 logging out ends the session and /my/ redirects to login',
    { tag: ['@smoke'] },
    async ({ app, factory }) => {
      // A throw-away user: logging out a shared stored session would break other tests.
      const user = await factory.user();
      await app.login.goto();
      await app.login.loginAndWaitForDashboard(user);

      await app.dashboard.userMenu.logout();
      await app.page.goto('/my/');

      await app.login.expectIsLoginPage();
    },
  );
});
