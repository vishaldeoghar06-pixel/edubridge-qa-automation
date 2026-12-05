import { expect } from '@playwright/test';
import { RichTextEditor } from '../../components/RichTextEditor.js';
import { QuizPage } from '../../pages/QuizPage.js';

/**
 * Seeds Moodle course activities (assignments, quizzes, pages) via the admin UI
 * because Moodle Web Services does not expose creation endpoints for those modules.
 * Reads created module IDs (cmid) back through the API.
 */
export class ActivitySeeder {
  constructor(adminPage, api) {
    this.page = adminPage;
    this.api = api;
    this.editor = new RichTextEditor(adminPage);
  }

  /** Create an online-text assignment and return { cmid, name }. */
  async assignment(courseId, assignmentData) {
    await this.page.goto(`/course/modedit.php?add=assign&course=${courseId}&section=0`);
    await this.page.getByLabel('Assignment name').fill(assignmentData.name);
    await this.editor.fill('id_introeditor', assignmentData.intro);

    const onlineText = this.page.getByRole('checkbox', { name: 'Online text' });
    if (!(await onlineText.isChecked())) {
      await onlineText.check();
    }

    await this.page.getByRole('button', { name: 'Save and return to course' }).click();
    await expect(this.page.getByRole('link', { name: assignmentData.name }).first()).toBeVisible();

    const cmid = await this.#findModuleId(courseId, assignmentData.name);
    return { cmid, ...assignmentData };
  }

  /** Create a Page activity with manual activity completion enabled. */
  async pageWithCompletion(courseId, name) {
    await this.page.goto(`/course/modedit.php?add=page&course=${courseId}&section=0`);
    await this.page.getByLabel('Name').fill(name);
    await this.editor.fill('id_page', 'Lesson page content for completion tracking.');

    // Expand Completion conditions section and choose manual completion.
    const completionToggle = this.page.getByRole('button', { name: /Completion conditions/i });
    if ((await completionToggle.getAttribute('aria-expanded')) !== 'true') {
      await completionToggle.click();
    }
    await this.page.getByRole('radio', { name: /manually mark the activity as done/i }).check();

    await this.page.getByRole('button', { name: 'Save and return to course' }).click();
    await expect(this.page.getByRole('link', { name }).first()).toBeVisible();

    const cmid = await this.#findModuleId(courseId, name);
    return { cmid, name };
  }

  /** Create a Quiz with 1 True/False and 1 Multiple-Choice question. */
  async quiz(courseId, quizData) {
    const quizPage = new QuizPage(this.page);
    await quizPage.createQuiz(courseId, quizData);
    await quizPage.openQuestionsTab();
    await quizPage.setMaxGrade(quizData.maxGrade);
    await quizPage.addTrueFalseQuestion(quizData.questions[0]);
    await quizPage.addMultipleChoiceQuestion(quizData.questions[1]);

    const cmid = await this.#findModuleId(courseId, quizData.name);
    return { cmid, ...quizData };
  }

  /** Helper to find a created activity's course module ID via Moodle Web Services API. */
  async #findModuleId(courseId, activityName) {
    const sections = await this.api.getCourseContents(courseId);
    for (const section of sections) {
      const mod = section.modules.find((m) => m.name === activityName);
      if (mod) {
        return mod.id;
      }
    }
    throw new Error(`Could not find seeded module "${activityName}" in course ${courseId}`);
  }
}
