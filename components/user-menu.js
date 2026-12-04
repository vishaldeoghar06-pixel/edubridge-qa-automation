import { expect } from '@playwright/test';

/** The avatar menu in the top-right corner of every logged-in Moodle page. */
export class UserMenu {
  toggle;

  constructor(page) {
    this.page = page;
    this.toggle = page.getByRole('button', { name: 'User menu' });
  }

  async open() {
    await this.toggle.click();
    await expect(this.item('Log out')).toBeVisible();
  }

  item(name) {
    return this.page.getByRole('menuitem', { name, exact: true });
  }

  async goToProfile() {
    await this.open();
    await this.item('Profile').click();
  }

  async logout() {
    await this.open();
    await this.item('Log out').click();
  }
}
