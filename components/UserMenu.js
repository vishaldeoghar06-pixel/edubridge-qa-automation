import { expect } from '@playwright/test';

/** Reusable component for Moodle's top-right user menu (profile & logout). */
export class UserMenu {
  constructor(page) {
    this.page = page;
    this.menuToggle = page.getByRole('button', { name: /User menu/i });
    this.logoutItem = page.getByRole('menuitem', { name: 'Log out' });
  }

  async open() {
    await this.menuToggle.click();
  }

  /** Assert the top-right user menu shows the logged-in user's full name. */
  async expectLoggedInAs(fullName) {
    await expect(this.menuToggle.getByRole('img', { name: fullName })).toBeVisible();
  }

  async logout() {
    await this.open();
    await this.logoutItem.click();
  }
}
