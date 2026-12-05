import { expect } from '@playwright/test';

/**
 * Reusable component for Moodle's TinyMCE rich-text editor.
 * TinyMCE renders inside a per-field iframe (`#<fieldId>_ifr`) with no unique ARIA label,
 * so targeting the iframe by id is the most reliable locator.
 */
export class RichTextEditor {
  constructor(page) {
    this.page = page;
  }

  async fill(fieldId, text) {
    // CSS selector is required here because Moodle's TinyMCE iframe is only uniquely identified by #<fieldId>_ifr.
    // eslint-disable-next-line playwright/no-raw-locators
    const editorBody = this.page.frameLocator(`iframe#${fieldId}_ifr`).locator('body');
    await expect(editorBody).toHaveAttribute('contenteditable', 'true');
    await editorBody.click();
    await editorBody.fill(text);
    // Trigger key + blur events so TinyMCE syncs its hidden <textarea> before form submission.
    if (text) {
      await editorBody.press('Space');
      await editorBody.press('Backspace');
      await editorBody.press('Tab');
    }
  }
}
