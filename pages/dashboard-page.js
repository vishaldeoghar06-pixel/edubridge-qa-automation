import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';

export class DashboardPage extends BasePage {
  async goto() {
    await this.page.goto('/my/');
  }

  /** Moodle greets the user by first name ("Welcome back, Sam! 👋") on the dashboard. */
  async expectGreets(firstname) {
    await expect(this.page).toHaveURL(/\/my\/(index\.php)?$/);
    await expect(this.heading).toContainText(firstname);
  }
}

export class ProfilePage extends BasePage {
  async expectFullName(fullname) {
    await expect(this.page).toHaveURL(/\/user\/profile\.php/);
    await expect(this.heading).toHaveText(fullname);
  }
}
