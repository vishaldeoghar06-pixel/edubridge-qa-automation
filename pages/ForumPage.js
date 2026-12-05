import { expect } from '@playwright/test';
import { RichTextEditor } from '../components/RichTextEditor.js';
import { BasePage } from './BasePage.js';

/** Page object for Moodle's Announcements / Forum activity. */
export class ForumPage extends BasePage {
  constructor(page) {
    super(page);
    this.editor = new RichTextEditor(page);
  }

  async postAnnouncement(subject, message) {
    await this.page.getByRole('link', { name: /Add discussion topic/i }).click();
    await this.page.getByLabel('Subject').fill(subject);
    await this.editor.fill('id_message', message);
    await this.page.getByRole('button', { name: 'Post to forum' }).click();
  }

  async expectPostVisible(subject, message) {
    const topicLink = this.page.getByRole('link', { name: subject }).first();
    await expect(topicLink).toBeVisible();
    await topicLink.click();
    await expect(this.page.getByText(message)).toBeVisible();
  }
}
