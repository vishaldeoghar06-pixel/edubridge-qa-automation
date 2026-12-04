import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';
import { RichTextEditor } from '../components/rich-text-editor.js';

/**
 * /course/modedit.php - the add/edit form shared by every activity type.
 * `open` goes straight to the form; that is how *seeding* creates activities, because Moodle
 * has no web-service function to create assignments, quizzes or pages. Journeys that test the
 * UI itself go through CoursePage.addActivity (activity chooser) instead.
 */
export class ActivityFormPage extends BasePage {
  saveAndDisplay;
  saveAndReturn;

  constructor(page) {
    super(page);
    this.saveAndDisplay = page.getByRole('button', { name: 'Save and display' });
    this.saveAndReturn = page.getByRole('button', { name: 'Save and return to course' });
  }

  async open(mod, courseId, section = 0) {
    await this.page.goto(
      `/course/modedit.php?add=${mod}&type=&course=${courseId}&section=${section}&return=0&sr=0`,
    );
    await expect(this.saveAndDisplay).toBeVisible();
  }

  async expandAll() {
    const expand = this.page
      .getByRole('link', { name: 'Expand all' })
      .or(this.page.getByRole('button', { name: 'Expand all' }));
    await expand.first().click();
  }

  /** Manual completion: "Students must manually mark the activity as done" (4.3+ radio, older select). */
  async enableManualCompletion() {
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
  name;
  onlineText;
  dueDate;

  constructor(page) {
    super(page);
    this.name = page.getByLabel('Assignment name');
    this.onlineText = page.getByRole('checkbox', { name: 'Online text', exact: true });
    this.dueDate = page.getByRole('group', { name: 'Due date' });
  }

  async setDueDate(date) {
    await this.dueDate.getByLabel('Enable').check();
    await this.dueDate.getByLabel('Day').selectOption(String(date.getDate()));
    await this.dueDate.getByLabel('Month').selectOption(String(date.getMonth() + 1));
    await this.dueDate.getByLabel('Year').selectOption(String(date.getFullYear()));
  }

  async fill(input) {
    await this.expandAll();
    await this.name.fill(input.name);
    if (input.dueInDays !== undefined) await this.setDueDate(daysFromNow(input.dueInDays));
    if (input.onlineText) await this.onlineText.check();
    else await this.onlineText.uncheck();
  }
}

export class PageFormPage extends ActivityFormPage {
  name;
  content;

  constructor(page) {
    super(page);
    this.name = page.getByLabel('Name', { exact: true });
    this.content = new RichTextEditor(page, 'id_page');
  }

  async fill(name, content) {
    await this.expandAll();
    await this.name.fill(name);
    await this.content.fill(content);
  }
}

export class QuizFormPage extends ActivityFormPage {
  name;

  constructor(page) {
    super(page);
    this.name = page.getByLabel('Name', { exact: true });
  }
}

export function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}
