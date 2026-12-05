import { expect } from '@playwright/test';
import { RichTextEditor } from '../components/RichTextEditor.js';
import { BasePage } from './BasePage.js';

/** Page object for Moodle Assignment creation, submission, and grading. */
export class AssignmentPage extends BasePage {
  constructor(page) {
    super(page);
    this.editor = new RichTextEditor(page);
    this.addSubmissionButton = page.getByRole('button', {
      name: /Add submission|Edit submission/i,
    });
    this.saveChangesButton = page.getByRole('button', { name: 'Save changes' });
  }

  async goto(cmid) {
    await super.goto(`/mod/assign/view.php?id=${cmid}`);
  }

  async gotoSubmissionForm(cmid) {
    await super.goto(`/mod/assign/view.php?id=${cmid}&action=editsubmission`);
  }

  /** Teacher creates an Assignment through the UI (tests mandatory name validation first). */
  async createWithValidationCheck(courseId, assignmentData) {
    await super.goto(`/course/modedit.php?add=assign&course=${courseId}&section=0`);

    // First submit with empty name to verify mandatory field validation.
    await this.page.getByRole('button', { name: 'Save and return to course' }).click();
    await this.validation.expectFieldError('You must supply a value here.');

    // Fill Assignment name, description, and ensure Online text submission is enabled.
    await this.page.getByLabel('Assignment name').fill(assignmentData.name);
    await this.editor.fill('id_introeditor', assignmentData.intro);

    const onlineTextCheckbox = this.page.getByRole('checkbox', { name: 'Online text' });
    if (!(await onlineTextCheckbox.isChecked())) {
      await onlineTextCheckbox.check();
    }

    // Ensure a due date is enabled.
    const dueDateCheckbox = this.page
      .getByRole('group', { name: 'Due date' })
      .getByRole('checkbox', { name: 'Enable' });
    if ((await dueDateCheckbox.count()) > 0 && !(await dueDateCheckbox.isChecked())) {
      await dueDateCheckbox.check();
    }

    await this.page.getByRole('button', { name: 'Save and return to course' }).click();
    await expect(this.page.getByRole('link', { name: assignmentData.name }).first()).toBeVisible();
  }

  async expectStatus(expectedStatus) {
    const statusRow = this.page.getByRole('row', { name: /Submission status/i });
    await expect(statusRow).toContainText(expectedStatus);
  }

  async submitOnlineText(text) {
    await this.addSubmissionButton.click();
    await this.editor.fill('id_onlinetext_editor', text);
    await this.saveChangesButton.click();
  }

  /** Submit with empty online text to verify Moodle blocks empty submissions. */
  async submitEmptyOnlineText() {
    await this.addSubmissionButton.click();
    await this.editor.fill('id_onlinetext_editor', '');
    await this.saveChangesButton.click();
  }

  async expectEmptySubmissionBlocked() {
    await expect(
      this.page.getByText(/Nothing was submitted|cannot submit an empty/i).first(),
    ).toBeVisible();
  }

  /** Teacher opens the Moodle Assignment grader for a student and saves grade + feedback. */
  async gradeStudent(cmid, studentId, grade, feedback) {
    await super.goto(`/mod/assign/view.php?id=${cmid}&action=grader&userid=${studentId}`);
    const gradeInput = this.page.getByLabel(/Grade out of/i);
    await expect(gradeInput).toBeVisible();
    await gradeInput.fill(String(grade));
    await this.editor.fill('id_assignfeedbackcomments_editor', feedback);
    await this.page.getByRole('button', { name: 'Save changes' }).click();
    await expect(
      this.page.getByText(/Changes to the grade and feedback were saved|Saved/i).first(),
    ).toBeVisible();
  }
}
