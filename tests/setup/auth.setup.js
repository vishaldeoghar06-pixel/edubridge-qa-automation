import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage.js';
import { getCredentials } from '../../utils/env.js';
import { authStatePath } from '../../utils/sandbox.js';

const ROLES = ['admin', 'teacher', 'student'];

for (const role of ROLES) {
  setup(`authenticate as ${role}`, async ({ page }) => {
    const { username, password } = getCredentials(role);
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.login(username, password);
    await expect(page).toHaveURL(/\/my\//);

    await page.context().storageState({ path: authStatePath(role) });
  });
}
