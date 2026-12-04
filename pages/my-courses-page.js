import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';
import { literal } from '../utils/text.js';

/**
 * /my/courses.php. The shared sandbox student is enrolled in courses by every candidate using
 * the site, so the page is always filtered by our unique course name before asserting.
 */
export class MyCoursesPage extends BasePage {
  search;

  constructor(page) {
    super(page);
    this.search = page.getByPlaceholder('Search');
  }

  async goto() {
    await this.page.goto('/my/courses.php');
    await expect(this.search).toBeVisible();
  }

  async filter(text) {
    await this.search.fill(text);
  }

  courseCard(fullname) {
    return this.page.getByRole('listitem').filter({ hasText: fullname });
  }

  async expectCourseListed(fullname) {
    await this.filter(fullname);
    await expect(this.page.getByRole('link', { name: literal(fullname) }).first()).toBeVisible();
  }

  async expectProgress(fullname, percent) {
    await this.filter(fullname);
    await expect(this.courseCard(fullname).first()).toContainText(
      new RegExp(`${percent}\\s*% complete`),
    );
  }
}
