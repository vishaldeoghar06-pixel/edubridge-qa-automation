import { expect } from '@playwright/test';
import { BasePage } from './BasePage.js';

/** Page object for a student's course Grades report (/grade/report/user/index.php?id=...). */
export class GradesPage extends BasePage {
  async goto(courseId) {
    await super.goto(`/grade/report/user/index.php?id=${courseId}`);
  }

  async expectGradeAndFeedback(activityName, expectedGrade, expectedFeedback) {
    const escaped = activityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const row = this.page.getByRole('row', { name: new RegExp(escaped, 'i') }).first();
    await expect(row).toContainText(expectedGrade);
    await expect(row).toContainText(expectedFeedback);
  }
}
