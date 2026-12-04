import { expect } from '@playwright/test';
import { BasePage } from './base-page.js';
import { ActivityChooser } from '../components/activity-chooser.js';
import { literal } from '../utils/text.js';

/** /course/view.php - the course home page. */
export class CoursePage extends BasePage {
  chooser;
  editMode;

  constructor(page) {
    super(page);
    this.chooser = new ActivityChooser(page);
    this.editMode = page.getByLabel('Edit mode');
  }

  async goto(courseId) {
    await this.page.goto(`/course/view.php?id=${courseId}`);
  }

  async expectTitle(fullname) {
    await expect(this.heading).toHaveText(fullname);
  }

  /** Section 0 is titled "General" in every course format and Moodle version we target. */
  section(name = 'General') {
    return this.page.getByRole('region', { name, exact: true });
  }

  async turnEditingOn() {
    await this.editMode.check();
    await expect(this.editMode).toBeChecked();
  }

  async addActivity(type, sectionName = 'General') {
    await this.turnEditingOn();
    await this.chooser.openFrom(this.section(sectionName));
    await this.chooser.choose(type);
  }

  activityLink(name) {
    return this.page.getByRole('link', { name: literal(name) }).first();
  }

  /**
   * Manual completion toggle next to an activity. Its visible text is "Mark as done" / "Done"
   * and its accessible name includes the activity ("Mark <name> as done"), so filtering on both
   * targets the right activity without positional selectors.
   */
  completionButton(activityName) {
    return this.page
      .getByRole('button', { name: literal(activityName) })
      .filter({ hasText: /Mark as done|Done/ });
  }

  async markDone(activityName) {
    const button = this.completionButton(activityName);
    await expect(button).toHaveText(/Mark as done/);
    await button.click();
    await expect(button).toHaveText(/Done/);
    await expect(button).not.toHaveText(/Mark as done/);
  }
}

/** /course/edit.php - course settings form. */
export class CourseSettingsPage extends BasePage {
  fullname;
  shortname;

  constructor(page) {
    super(page);
    this.fullname = page.getByLabel('Course full name');
    this.shortname = page.getByLabel('Course short name');
  }

  async goto(courseId) {
    await this.page.goto(`/course/edit.php?id=${courseId}`);
  }

  async expectValues(fullname, shortname) {
    await expect(this.fullname).toHaveValue(fullname);
    await expect(this.shortname).toHaveValue(shortname);
  }
}

/** /course/search.php - the public course search, which also prints each course's category. */
export class CourseSearchPage extends BasePage {
  async search(text) {
    await this.page.goto(`/course/search.php?search=${encodeURIComponent(text)}`);
  }

  result(fullname) {
    return this.page.getByRole('listitem').filter({
      has: this.page.getByRole('link', { name: fullname, exact: true }),
    });
  }

  async expectResult(fullname, categoryName) {
    const result = this.result(fullname);
    await expect(result.getByRole('link', { name: fullname, exact: true })).toBeVisible();
    await expect(result).toContainText(categoryName);
  }
}

/** /user/index.php - participants list and the "Enrol users" dialog. */
export class ParticipantsPage extends BasePage {
  enrolDialog;

  constructor(page) {
    super(page);
    this.enrolDialog = page.getByRole('dialog', { name: 'Enrol users' });
  }

  async goto(courseId) {
    await this.page.goto(`/user/index.php?id=${courseId}`);
  }

  async enrolUser(search, optionText, role = 'Student') {
    await this.page.getByRole('button', { name: 'Enrol users' }).first().click();
    await expect(this.enrolDialog).toBeVisible();
    await this.enrolDialog.getByPlaceholder('Search').fill(search);
    // Results come from an AJAX search; the option appearing is the synchronisation point.
    await this.page.getByRole('option', { name: optionText }).click();
    await this.enrolDialog.getByLabel('Assign role').selectOption({ label: role });
    await this.enrolDialog.getByRole('button', { name: 'Enrol users' }).click();
    await expect(this.enrolDialog).toBeHidden();
  }

  participantRow(fullname) {
    return this.page.getByRole('row').filter({ hasText: fullname });
  }

  async expectParticipant(fullname, role) {
    await expect(this.participantRow(fullname)).toContainText(role);
  }
}
