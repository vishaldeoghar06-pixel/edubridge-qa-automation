import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import { RichTextEditor } from '../components/rich-text-editor';

/** Course "Announcements" (news) forum. */
export class AnnouncementsPage extends BasePage {
  readonly message: RichTextEditor;

  constructor(page: Page) {
    super(page);
    this.message = new RichTextEditor(page, 'id_message');
  }

  /** The news forum is created lazily by Moodle the first time the course page is viewed. */
  async openFromCourse(courseId: number): Promise<void> {
    await this.page.goto(`/course/view.php?id=${courseId}`);
    await this.page.getByRole('link', { name: 'Announcements' }).first().click();
    await expect(this.heading).toHaveText('Announcements');
  }

  async post(subject: string, body: string): Promise<void> {
    await this.page
      .getByRole('link', { name: /Add (a new )?(announcement|discussion topic)/ })
      .or(this.page.getByRole('button', { name: /Add (a new )?(announcement|discussion topic)/ }))
      .first()
      .click();
    await this.page.getByLabel('Subject').fill(subject);
    await this.message.fill(body);
    await this.page.getByRole('button', { name: 'Post to forum' }).click();
    await expect(this.discussion(subject)).toBeVisible();
  }

  discussion(subject: string): Locator {
    return this.page.getByRole('link', { name: subject, exact: true });
  }
}
