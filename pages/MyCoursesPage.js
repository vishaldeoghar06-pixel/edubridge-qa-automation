import { expect } from '@playwright/test';
import { BasePage } from './BasePage.js';

/** Page object for Moodle's "My courses" page (/my/courses.php). */
export class MyCoursesPage extends BasePage {
  async goto() {
    await super.goto('/my/courses.php');
  }

  async expectCourseVisible(fullname) {
    await expect(this.page.getByRole('link', { name: fullname }).first()).toBeVisible();
  }

  async openCourse(fullname) {
    await this.page.getByRole('link', { name: fullname }).first().click();
  }
}
