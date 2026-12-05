import { expect } from '@playwright/test';
import { BasePage } from './BasePage.js';

/** Page object for Moodle's login screen (/login/index.php). */
export class LoginPage extends BasePage {
  constructor(page) {
    super(page);
    this.usernameInput = page.getByPlaceholder('Username');
    this.passwordInput = page.getByPlaceholder('Password');
    this.loginButton = page.getByRole('button', { name: 'Log in', exact: true });
  }

  async goto() {
    await super.goto('/login/index.php');
  }

  async login(username, password) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  async expectLoginError(message) {
    await expect(this.page.getByRole('alert')).toContainText(message);
  }
}
