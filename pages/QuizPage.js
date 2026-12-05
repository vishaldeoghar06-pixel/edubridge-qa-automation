import { expect } from '@playwright/test';
import { RichTextEditor } from '../components/RichTextEditor.js';
import { BasePage } from './BasePage.js';

/** Page object for Moodle Quiz creation, question editing, and student attempts. */
export class QuizPage extends BasePage {
  constructor(page) {
    super(page);
    this.editor = new RichTextEditor(page);
  }

  /** Teacher creates a Quiz activity from the course page (Edit mode must be on). */
  async createQuiz(courseId, quizData) {
    await super.goto(`/course/modedit.php?add=quiz&course=${courseId}&section=0`);
    await this.page.getByLabel('Name').fill(quizData.name);
    await this.editor.fill('id_introeditor', quizData.intro);
    await this.page.getByRole('button', { name: 'Save and display' }).click();
    await expect(this.page.getByRole('heading', { name: quizData.name })).toBeVisible();
  }

  /** Open "Questions" tab and set maximum grade on the quiz. */
  async openQuestionsTab() {
    await this.page.getByRole('menuitem', { name: 'Questions' }).click();
  }

  async setMaxGrade(maxGrade) {
    const input = this.page.getByLabel('Maximum grade');
    if (Number(await input.inputValue()) === Number(maxGrade)) {
      return;
    }
    await input.fill(String(maxGrade));
    await this.page.getByRole('button', { name: 'Save' }).first().click();
    await expect(input).toHaveValue(Number(maxGrade).toFixed(2));
  }

  /** Add a True/False question to the currently open quiz Questions page. */
  async addTrueFalseQuestion(question) {
    await expect(this.page).toHaveURL(/\/mod\/quiz\/edit\.php/);
    // Wait until Moodle finishes initializing RequireJS handlers (like the Add Question modal).
    await this.page.waitForFunction(() => window['M']?.util?.pending_js?.length === 0);
    await this.page.getByRole('button', { name: 'Add' }).last().click();
    await this.page.getByRole('menuitem', { name: /a new question/i }).click();

    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('True/False').check();
    await dialog.getByRole('button', { name: 'Add' }).click();

    await this.page.getByLabel('Question name').fill(question.name);
    await this.editor.fill('id_questiontext', question.text);
    await this.page.getByLabel('Correct answer').selectOption({ label: question.correctAnswer });
    await this.page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(this.page.getByText(question.name)).toBeVisible();
  }

  /** Add a Multiple-Choice question to the currently open quiz Questions page. */
  async addMultipleChoiceQuestion(question) {
    await expect(this.page).toHaveURL(/\/mod\/quiz\/edit\.php/);
    await this.page.waitForFunction(() => window['M']?.util?.pending_js?.length === 0);
    await this.page.getByRole('button', { name: 'Add' }).last().click();
    await this.page.getByRole('menuitem', { name: /a new question/i }).click();

    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Multiple choice').check();
    await dialog.getByRole('button', { name: 'Add' }).click();

    await this.page.getByLabel('Question name').fill(question.name);
    await this.editor.fill('id_questiontext', question.text);

    for (let i = 0; i < question.choices.length; i += 1) {
      const choice = question.choices[i];
      await this.editor.fill(`id_answer_${i}`, choice.text);
      // CSS id is required because Moodle repeats identical "Grade" labels for every answer choice.
      await this.page.locator(`#id_fraction_${i}`).selectOption({ label: choice.grade });
    }

    await this.page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(this.page.getByText(question.name)).toBeVisible();
  }

  async goto(cmid) {
    await super.goto(`/mod/quiz/view.php?id=${cmid}`);
  }

  /** Student starts a quiz attempt, selects answers by visible label, and submits. */
  async attemptAndSubmit(answers) {
    await this.page.getByRole('button', { name: /Attempt quiz/i }).click();

    for (let i = 0; i < answers.length; i += 1) {
      await this.page.getByRole('radio', { name: new RegExp(answers[i], 'i') }).check();
      if (i < answers.length - 1) {
        const nextButton = this.page.getByRole('button', { name: 'Next page' });
        if ((await nextButton.count()) > 0) {
          await nextButton.click();
        }
      }
    }

    await this.page.getByRole('button', { name: 'Finish attempt ...' }).click();
    await this.page.getByRole('button', { name: 'Submit all and finish' }).click();
    await this.page
      .getByRole('dialog')
      .getByRole('button', { name: 'Submit all and finish' })
      .click();
  }

  async expectGradeSummary(expectedText) {
    const gradeRow = this.page.getByRole('row', { name: /Grade/i }).first();
    await expect(gradeRow).toContainText(expectedText);
  }
}
