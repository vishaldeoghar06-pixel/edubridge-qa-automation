import { expect, type Locator, type Page } from '@playwright/test';

/** The avatar menu in the top-right corner of every logged-in Moodle page. */
export class UserMenu {
  readonly toggle: Locator;

  constructor(private readonly page: Page) {
    this.toggle = page.getByRole('button', { name: 'User menu' });
  }

  async open(): Promise<void> {
    await this.toggle.click();
    await expect(this.item('Log out')).toBeVisible();
  }

  item(name: string): Locator {
    return this.page.getByRole('menuitem', { name, exact: true });
  }

  async goToProfile(): Promise<void> {
    await this.open();
    await this.item('Profile').click();
  }

  async logout(): Promise<void> {
    await this.open();
    await this.item('Log out').click();
  }
}
