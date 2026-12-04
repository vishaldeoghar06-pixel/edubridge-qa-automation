import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import type { Credentials } from '../utils/env';

export class LoginPage extends BasePage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    super(page);
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password', { exact: true });
    this.submit = page.getByRole('button', { name: 'Log in' });
    this.error = page.getByRole('alert');
  }

  async goto(): Promise<void> {
    await this.page.goto('/login/index.php');
    await expect(this.username).toBeVisible();
  }

  async login({ username, password }: Credentials): Promise<void> {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }

  async loginAndWaitForDashboard(credentials: Credentials): Promise<void> {
    await this.login(credentials);
    await expect(this.page).toHaveURL(/\/my\/(index\.php)?$/);
  }

  async expectError(message: string): Promise<void> {
    await expect(this.error).toHaveText(message);
    await expect(this.page).toHaveURL(/\/login\/index\.php/);
  }

  async expectIsLoginPage(): Promise<void> {
    await expect(this.page).toHaveURL(/\/login\/index\.php/);
    await expect(this.submit).toBeVisible();
  }
}
