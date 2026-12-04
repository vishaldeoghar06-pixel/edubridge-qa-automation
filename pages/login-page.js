import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';

export class LoginPage extends BasePage {
  username;
  password;
  submit;
  error;

  constructor(page) {
    super(page);
    this.username = page.getByLabel('Username');
    this.password = page.getByLabel('Password', { exact: true });
    this.submit = page.getByRole('button', { name: 'Log in' });
    this.error = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/login/index.php');
    await expect(this.username).toBeVisible();
  }

  async login({ username, password }) {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }

  async loginAndWaitForDashboard(credentials) {
    await this.login(credentials);
    await expect(this.page).toHaveURL(/\/my\/(index\.php)?$/);
  }

  async expectError(message) {
    await expect(this.error).toHaveText(message);
    await expect(this.page).toHaveURL(/\/login\/index\.php/);
  }

  async expectIsLoginPage() {
    await expect(this.page).toHaveURL(/\/login\/index\.php/);
    await expect(this.submit).toBeVisible();
  }
}
