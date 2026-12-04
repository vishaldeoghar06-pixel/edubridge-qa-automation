import { expect, type Locator, type Page } from '@playwright/test';
import { literal } from '../utils/text';

export const REQUIRED_FIELD_MESSAGE = 'You must supply a value here.';

/**
 * Moodle form validation messages. Moodle marks an invalid field with aria-invalid="true" and
 * links the "- You must supply a value here." text to it through aria-describedby, so the
 * assertion goes through the accessibility tree: the same way a screen-reader user perceives
 * the error, with no CSS selector for the feedback element.
 */
export class FormValidation {
  constructor(private readonly page: Page) {}

  async expectFieldError(
    field: Locator,
    message: string | RegExp = REQUIRED_FIELD_MESSAGE,
  ): Promise<void> {
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(
      typeof message === 'string' ? literal(message) : message,
    );
  }

  async expectNoFieldError(field: Locator): Promise<void> {
    await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  }

  /** Server-side notifications ("Nothing was submitted", "Changes saved"...). */
  notification(text: string | RegExp): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }
}
