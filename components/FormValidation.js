import { expect } from '@playwright/test';

/** Reusable component for Moodle form validation errors and alert banners. */
export class FormValidation {
  constructor(page) {
    this.page = page;
    this.alertBanner = page.getByRole('alert');
  }

  async expectAlertContains(text) {
    await expect(this.alertBanner.first()).toContainText(text);
  }

  async expectFieldError(text) {
    await expect(this.page.getByText(text).first()).toBeVisible();
  }
}
