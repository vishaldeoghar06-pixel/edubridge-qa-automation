import { expect, type FrameLocator, type Page } from '@playwright/test';

/**
 * Moodle's default editor (TinyMCE since 4.1) renders the editable body inside an iframe whose
 * id is `<textarea id>_ifr`. The iframe has no accessible name that is unique per field
 * (every editor is titled "Rich text area"), and the backing <textarea> is hidden, so a
 * user-facing locator cannot target one specific editor on forms with several of them
 * (e.g. question text + three answer choices). The stable field id is therefore used here,
 * in this one component, and nowhere else.
 */
export class RichTextEditor {
  private readonly frame: FrameLocator;

  constructor(
    private readonly page: Page,
    /** Id of the underlying textarea, e.g. "id_onlinetext_editor". */
    private readonly fieldId: string,
  ) {
    this.frame = page.frameLocator(`#${fieldId}_ifr`);
  }

  get body() {
    // eslint-disable-next-line playwright/no-raw-locators -- the editable <body> inside TinyMCE's iframe has no role
    return this.frame.locator('body');
  }

  async fill(text: string): Promise<void> {
    // The editor initialises asynchronously; wait until TinyMCE has made the body editable.
    await expect(this.body).toHaveAttribute('contenteditable', 'true');
    await this.body.fill(text);
    await expect(this.body).toHaveText(text);
  }

  async clear(): Promise<void> {
    await expect(this.body).toHaveAttribute('contenteditable', 'true');
    await this.body.fill('');
  }
}
