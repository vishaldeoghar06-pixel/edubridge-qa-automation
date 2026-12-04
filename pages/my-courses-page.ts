import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import { literal } from '../utils/text';

/**
 * /my/courses.php. The shared sandbox student is enrolled in courses by every candidate using
 * the site, so the page is always filtered by our unique course name before asserting.
 */
export class MyCoursesPage extends BasePage {
  readonly search: Locator;

  constructor(page: Page) {
    super(page);
    this.search = page.getByPlaceholder('Search');
  }

  async goto(): Promise<void> {
    await this.page.goto('/my/courses.php');
    await expect(this.search).toBeVisible();
  }

  async filter(text: string): Promise<void> {
    await this.search.fill(text);
  }

  courseCard(fullname: string): Locator {
    return this.page.getByRole('listitem').filter({ hasText: fullname });
  }

  async expectCourseListed(fullname: string): Promise<void> {
    await this.filter(fullname);
    await expect(this.page.getByRole('link', { name: literal(fullname) }).first()).toBeVisible();
  }

  async expectProgress(fullname: string, percent: number): Promise<void> {
    await this.filter(fullname);
    await expect(this.courseCard(fullname).first()).toContainText(
      new RegExp(`${percent}\\s*% complete`),
    );
  }
}
