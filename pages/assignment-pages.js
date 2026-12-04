import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';
import { RichTextEditor } from '../components/rich-text-editor.js';
import { literal } from '../utils/text.js';

export const SUBMISSION_STATUS = {
  submitted: 'Submitted for grading',
  /** Wording differs between Moodle versions for "no submission yet". */
  notSubmitted: /No attempt|No submissions? have been made yet|No submission/,
};

/** /mod/assign/view.php - student and teacher view of an assignment. */
export class AssignmentPage extends BasePage {
  onlineTextEditor;
  addSubmission;
  saveChanges;
  submissionStatus;

  constructor(page) {
    super(page);
    this.onlineTextEditor = new RichTextEditor(page, 'id_onlinetext_editor');
    this.addSubmission = page.getByRole('button', { name: 'Add submission' });
    this.saveChanges = page.getByRole('button', { name: 'Save changes' });
    this.submissionStatus = page.getByRole('row', { name: /Submission status/ });
  }

  async goto(cmid) {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}`);
  }

  async gotoEditSubmission(cmid) {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}&action=editsubmission`);
  }

  async submitOnlineText(text) {
    await this.addSubmission.click();
    if (text) await this.onlineTextEditor.fill(text);
    else await this.onlineTextEditor.clear();
    await this.saveChanges.click();
  }

  async expectStatus(status) {
    await expect(this.submissionStatus).toContainText(status);
  }
}

/** Single-submission grading screen (the "grader"). */
export class GraderPage extends BasePage {
  grade;
  feedback;

  constructor(page) {
    super(page);
    this.grade = page.getByLabel(/Grade out of/);
    this.feedback = new RichTextEditor(page, 'id_assignfeedbackcomments_editor');
  }

  async goto(cmid, userId) {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}&action=grader&userid=${userId}`);
    await expect(this.grade).toBeEditable();
  }

  async gradeWithFeedback(grade, feedback) {
    await this.grade.fill(String(grade));
    await this.feedback.fill(feedback);
    await this.page.getByRole('button', { name: 'Save changes' }).click();
    await expect(
      this.page.getByText(/changes to the grade and feedback were saved/i),
    ).toBeVisible();
  }
}

/** /grade/report/user/index.php - the student's "Grades" report. */
export class GradesReportPage extends BasePage {
  async goto(courseId) {
    await this.page.goto(`/grade/report/user/index.php?id=${courseId}`);
  }

  row(itemName) {
    return this.page.getByRole('row').filter({
      has: this.page.getByRole('link', { name: literal(itemName) }),
    });
  }

  async expectGrade(itemName, grade, feedback) {
    const row = this.row(itemName);
    await expect(row).toContainText(grade);
    await expect(row).toContainText(feedback);
  }
}
