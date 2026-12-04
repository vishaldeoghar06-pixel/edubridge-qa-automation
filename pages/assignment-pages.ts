import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import { RichTextEditor } from '../components/rich-text-editor';
import { literal } from '../utils/text';

export const SUBMISSION_STATUS = {
  submitted: 'Submitted for grading',
  /** Wording differs between Moodle versions for "no submission yet". */
  notSubmitted: /No attempt|No submissions? have been made yet|No submission/,
} as const;

/** /mod/assign/view.php - student and teacher view of an assignment. */
export class AssignmentPage extends BasePage {
  readonly onlineTextEditor: RichTextEditor;
  readonly addSubmission: Locator;
  readonly saveChanges: Locator;
  readonly submissionStatus: Locator;

  constructor(page: Page) {
    super(page);
    this.onlineTextEditor = new RichTextEditor(page, 'id_onlinetext_editor');
    this.addSubmission = page.getByRole('button', { name: 'Add submission' });
    this.saveChanges = page.getByRole('button', { name: 'Save changes' });
    this.submissionStatus = page.getByRole('row', { name: /Submission status/ });
  }

  async goto(cmid: number): Promise<void> {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}`);
  }

  async gotoEditSubmission(cmid: number): Promise<void> {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}&action=editsubmission`);
  }

  async submitOnlineText(text: string): Promise<void> {
    await this.addSubmission.click();
    if (text) await this.onlineTextEditor.fill(text);
    else await this.onlineTextEditor.clear();
    await this.saveChanges.click();
  }

  async expectStatus(status: string | RegExp): Promise<void> {
    await expect(this.submissionStatus).toContainText(status);
  }
}

/** Single-submission grading screen (the "grader"). */
export class GraderPage extends BasePage {
  readonly grade: Locator;
  readonly feedback: RichTextEditor;

  constructor(page: Page) {
    super(page);
    this.grade = page.getByLabel(/Grade out of/);
    this.feedback = new RichTextEditor(page, 'id_assignfeedbackcomments_editor');
  }

  async goto(cmid: number, userId: number): Promise<void> {
    await this.page.goto(`/mod/assign/view.php?id=${cmid}&action=grader&userid=${userId}`);
    await expect(this.grade).toBeEditable();
  }

  async gradeWithFeedback(grade: number, feedback: string): Promise<void> {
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
  async goto(courseId: number): Promise<void> {
    await this.page.goto(`/grade/report/user/index.php?id=${courseId}`);
  }

  row(itemName: string): Locator {
    return this.page
      .getByRole('row')
      .filter({ has: this.page.getByRole('link', { name: literal(itemName) }) });
  }

  async expectGrade(itemName: string, grade: string, feedback: string): Promise<void> {
    const row = this.row(itemName);
    await expect(row).toContainText(grade);
    await expect(row).toContainText(feedback);
  }
}
