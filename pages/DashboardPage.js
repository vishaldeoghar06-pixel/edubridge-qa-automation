import { expect } from '@playwright/test';
import { BasePage } from './BasePage.js';

/** Page object for the authenticated Moodle Dashboard (/my/). */
export class DashboardPage extends BasePage {
  async goto() {
    await super.goto('/my/');
  }

  async expectLoaded(fullName) {
    await expect(this.page).toHaveURL(/\/my\//);
    await expect(this.page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await this.userMenu.expectLoggedInAs(fullName);
  }
}
