import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import { RichTextEditor } from '../components/rich-text-editor';
import type { AssignmentInput } from '../data/types';

type ModName = 'assign' | 'quiz' | 'page' | 'forum';

/**
 * /course/modedit.php - the add/edit form shared by every activity type.
 * `open` goes straight to the form; that is how *seeding* creates activities, because Moodle
 * has no web-service function to create assignments, quizzes or pages. Journeys that test the
 * UI itself go through CoursePage.addActivity (activity chooser) instead.
 */
export class ActivityFormPage extends BasePage {
  readonly saveAndDisplay: Locator;
  readonly saveAndReturn: Locator;

  constructor(page: Page) {
    super(page);
    this.saveAndDisplay = page.getByRole('button', { name: 'Save and display' });
    this.saveAndReturn = page.getByRole('button', { name: 'Save and return to course' });
  }

  async open(mod: ModName, courseId: number, section = 0): Promise<void> {
    await this.page.goto(
      `/course/modedit.php?add=${mod}&type=&course=${courseId}&section=${section}&return=0&sr=0`,
    );
    await expect(this.saveAndDisplay).toBeVisible();
  }

  async expandAll(): Promise<void> {
    const expand = this.page
      .getByRole('link', { name: 'Expand all' })
      .or(this.page.getByRole('button', { name: 'Expand all' }));
    await expand.first().click();
  }

  /** Manual completion: "Students must manually mark the activity as done" (4.3+ radio, older select). */
  async enableManualCompletion(): Promise<void> {
    const radio = this.page.getByLabel(/Students must manually mark the activity as done/);
    const select = this.page.getByLabel('Completion tracking');
    await expect(radio.or(select).first()).toBeVisible();
    if (await radio.isVisible()) {
      await radio.check();
    } else {
      await select.selectOption({ label: 'Students can manually mark the activity as completed' });
    }
  }
}

export class AssignmentFormPage extends ActivityFormPage {
  readonly name: Locator;
  readonly onlineText: Locator;
  readonly dueDate: Locator;

  constructor(page: Page) {
    super(page);
    this.name = page.getByLabel('Assignment name');
    this.onlineText = page.getByRole('checkbox', { name: 'Online text', exact: true });
    this.dueDate = page.getByRole('group', { name: 'Due date' });
  }

  async setDueDate(date: Date): Promise<void> {
    await this.dueDate.getByLabel('Enable').check();
    await this.dueDate.getByLabel('Day').selectOption(String(date.getDate()));
    await this.dueDate.getByLabel('Month').selectOption(String(date.getMonth() + 1));
    await this.dueDate.getByLabel('Year').selectOption(String(date.getFullYear()));
  }

  async fill(input: AssignmentInput): Promise<void> {
    await this.expandAll();
    await this.name.fill(input.name);
    if (input.dueInDays !== undefined) await this.setDueDate(daysFromNow(input.dueInDays));
    if (input.onlineText) await this.onlineText.check();
    else await this.onlineText.uncheck();
  }
}

export class PageFormPage extends ActivityFormPage {
  readonly name: Locator;
  readonly content: RichTextEditor;

  constructor(page: Page) {
    super(page);
    this.name = page.getByLabel('Name', { exact: true });
    this.content = new RichTextEditor(page, 'id_page');
  }

  async fill(name: string, content: string): Promise<void> {
    await this.expandAll();
    await this.name.fill(name);
    await this.content.fill(content);
  }
}

export class QuizFormPage extends ActivityFormPage {
  readonly name: Locator;

  constructor(page: Page) {
    super(page);
    this.name = page.getByLabel('Name', { exact: true });
  }
}

export function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}
