import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../../pages/login-page';
import { credentialsFor, type Role } from '../../utils/env';
import { storageStatePath } from '../../utils/sandbox';

/**
 * Logs each role in once through the real login form and saves cookies to .auth/<role>.json.
 * UI tests reuse these through the asAdmin / asTeacher / asStudent fixtures. Tests that test
 * login or logout never use them: logging out a stored session would invalidate it for every
 * other test sharing the file.
 */
const roles: Role[] = ['admin', 'teacher', 'student'];

for (const role of roles) {
  setup(`authenticate as ${role}`, async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto();
    await login.loginAndWaitForDashboard(credentialsFor(role));
    const state = await page.context().storageState({ path: storageStatePath(role) });
    expect(state.cookies.map((c) => c.name)).toContainEqual(
      expect.stringMatching(/^MoodleSession/),
    );
  });
}
