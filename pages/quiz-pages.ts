import { expect, type Locator } from '@playwright/test';
import { BasePage } from './base-page';
import { RichTextEditor } from '../components/rich-text-editor';
import type { QuizQuestion, QuizQuestionMultichoice, QuizQuestionTrueFalse } from '../data/types';
import { literal } from '../utils/text';

/** /mod/quiz/edit.php - the teacher's "Questions" page. */
export class QuizEditPage extends BasePage {
  async goto(cmid: number): Promise<void> {
    await this.page.goto(`/mod/quiz/edit.php?cmid=${cmid}`);
  }

  async addQuestion(question: QuizQuestion): Promise<void> {
    await this.page
      .getByRole('button', { name: 'Add' })
      .or(this.page.getByRole('link', { name: 'Add', exact: true }))
      .first()
      .click();
    await this.page.getByRole('menuitem', { name: /a new question/ }).click();
    const typeDialog = this.page.getByRole('dialog', { name: /Choose a question type to add/ });
    await typeDialog
      .getByLabel(question.type === 'truefalse' ? 'True/False' : 'Multiple choice')
      .check();
    await typeDialog.getByRole('button', { name: 'Add', exact: true }).click();

    const form = new QuestionFormPage(this.page);
    if (question.type === 'truefalse') await form.fillTrueFalse(question);
    else await form.fillMultichoice(question);
    await this.page.getByRole('button', { name: 'Save changes' }).click();
    await expect(this.questionRow(question.name)).toBeVisible();
  }

  questionRow(name: string): Locator {
    return this.page.getByRole('listitem').filter({ hasText: name });
  }

  async expectQuestions(names: string[]): Promise<void> {
    for (const name of names) await expect(this.questionRow(name).first()).toBeVisible();
    await expect(this.page.getByText(new RegExp(`Questions:\\s*${names.length}`))).toBeVisible();
  }
}

/**
 * Question editing form. Answer blocks repeat identical labels ("Choice 1", "Grade" x N) and
 * every answer is its own TinyMCE iframe, so the per-answer grade selects are addressed by
 * Moodle's stable form ids (id_fraction_N). This is the one place in the suite that does so.
 */
export class QuestionFormPage extends BasePage {
  private async fillCommon(name: string, text: string): Promise<void> {
    await this.page.getByLabel('Question name').fill(name);
    await new RichTextEditor(this.page, 'id_questiontext').fill(text);
  }

  async fillTrueFalse(question: QuizQuestionTrueFalse): Promise<void> {
    await this.fillCommon(question.name, question.text);
    await this.page
      .getByLabel('Correct answer')
      .selectOption({ label: question.correct ? 'True' : 'False' });
  }

  async fillMultichoice(question: QuizQuestionMultichoice): Promise<void> {
    await this.fillCommon(question.name, question.text);
    for (const [index, choice] of question.choices.entries()) {
      await new RichTextEditor(this.page, `id_answer_${index}`).fill(choice.text);
      // CSS justified above: repeated "Grade" labels cannot be told apart by role or label.
      await this.page
        .locator(`#id_fraction_${index}`)
        .selectOption({ label: choice.correct ? '100%' : 'None' });
    }
  }
}

/** Student attempt flow: /mod/quiz/view.php -> attempt -> summary -> review. */
export class QuizAttemptPage extends BasePage {
  async start(cmid: number): Promise<void> {
    await this.page.goto(`/mod/quiz/view.php?id=${cmid}`);
    await this.page.getByRole('button', { name: /Attempt quiz|Continue your attempt/ }).click();
    const startDialog = this.page.getByRole('dialog', { name: /Start attempt/ });
    const firstQuestion = this.page.getByRole('heading', { name: /Question 1/ });
    await expect(startDialog.or(firstQuestion).first()).toBeVisible();
    if (await startDialog.isVisible())
      await startDialog.getByRole('button', { name: 'Start attempt' }).click();
  }

  /** Picks an answer by its visible label in the given question, e.g. ("Question 2", /Unit tests/). */
  async answer(questionHeading: string, option: string): Promise<void> {
    const question = this.page
      .getByRole('group', { name: new RegExp(questionHeading) })
      .or(this.page.getByRole('region', { name: new RegExp(questionHeading) }));
    await question
      .first()
      .getByRole('radio', { name: literal(option) })
      .check();
  }

  async nextPage(): Promise<void> {
    await this.page.getByRole('button', { name: 'Next page' }).click();
  }

  async finishAndSubmit(): Promise<void> {
    await this.page
      .getByRole('button', { name: 'Finish attempt ...' })
      .or(this.page.getByRole('button', { name: /Finish attempt/ }))
      .first()
      .click();
    await this.page.getByRole('button', { name: 'Submit all and finish' }).click();
    const confirm = this.page.getByRole('dialog', {
      name: /Submit all your answers and finish\?|Confirmation/,
    });
    await confirm.getByRole('button', { name: 'Submit all and finish' }).click();
    await expect(this.page).toHaveURL(/\/mod\/quiz\/review\.php/);
  }

  async expectGrade(grade: number, maxGrade: number): Promise<void> {
    await expect(
      this.page.getByText(`${grade.toFixed(2)} out of ${maxGrade.toFixed(2)}`),
    ).toBeVisible();
  }
}
