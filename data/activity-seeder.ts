import { expect } from '@playwright/test';
import type { MoodleApi } from '../api/moodle-api';
import type { App } from '../pages/app';
import type { AssignmentInput, QuizInput } from './types';

export interface SeededActivity {
  /** Course-module id: what /mod/x/view.php?id= expects. */
  cmid: number;
  /** Activity instance id: what mod_* web-service functions expect. */
  instance: number;
  name: string;
}

/**
 * Moodle's web services cannot create assignments, quizzes or pages, so activity *seeding* goes
 * through the admin's add-activity form (direct URL, no chooser clicks) and the result is read
 * back through the API. Courses, users and enrolments still come from the API.
 * Activities are deleted together with their course by the factory cleanup.
 */
export class ActivitySeeder {
  constructor(
    private readonly admin: App,
    private readonly api: MoodleApi,
  ) {}

  async assignment(courseId: number, input: AssignmentInput): Promise<SeededActivity> {
    await this.admin.assignmentForm.open('assign', courseId);
    await this.admin.assignmentForm.fill(input);
    await this.admin.assignmentForm.saveAndReturn.click();
    return this.lookup(courseId, 'assign', input.name);
  }

  async page(
    courseId: number,
    name: string,
    content: string,
    manualCompletion = false,
  ): Promise<SeededActivity> {
    await this.admin.pageForm.open('page', courseId);
    await this.admin.pageForm.fill(name, content);
    if (manualCompletion) await this.admin.pageForm.enableManualCompletion();
    await this.admin.pageForm.saveAndReturn.click();
    return this.lookup(courseId, 'page', name);
  }

  async quiz(courseId: number, input: QuizInput): Promise<SeededActivity> {
    await this.admin.quizForm.open('quiz', courseId);
    await this.admin.quizForm.name.fill(input.name);
    await this.admin.quizForm.saveAndReturn.click();
    const quiz = await this.lookup(courseId, 'quiz', input.name);
    await this.admin.quizEdit.goto(quiz.cmid);
    for (const question of input.questions) await this.admin.quizEdit.addQuestion(question);
    return quiz;
  }

  private async lookup(courseId: number, modname: string, name: string): Promise<SeededActivity> {
    await expect(this.admin.page).toHaveURL(/\/course\/view\.php/);
    const sections = await this.api.getContents(courseId);
    const module = sections
      .flatMap((s) => s.modules)
      .find((m) => m.modname === modname && m.name === name);
    if (!module?.instance)
      throw new Error(`Seeded ${modname} "${name}" not found in course ${courseId}`);
    return { cmid: module.id, instance: module.instance, name };
  }
}
