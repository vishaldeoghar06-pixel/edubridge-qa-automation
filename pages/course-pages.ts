import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';
import { ActivityChooser, type ActivityType } from '../components/activity-chooser';
import { literal } from '../utils/text';

/** /course/view.php - the course home page. */
export class CoursePage extends BasePage {
  readonly chooser: ActivityChooser;
  readonly editMode: Locator;

  constructor(page: Page) {
    super(page);
    this.chooser = new ActivityChooser(page);
    this.editMode = page.getByLabel('Edit mode');
  }

  async goto(courseId: number): Promise<void> {
    await this.page.goto(`/course/view.php?id=${courseId}`);
  }

  async expectTitle(fullname: string): Promise<void> {
    await expect(this.heading).toHaveText(fullname);
  }

  /** Section 0 is titled "General" in every course format and Moodle version we target. */
  section(name = 'General'): Locator {
    return this.page.getByRole('region', { name, exact: true });
  }

  async turnEditingOn(): Promise<void> {
    await this.editMode.check();
    await expect(this.editMode).toBeChecked();
  }

  async addActivity(type: ActivityType, sectionName = 'General'): Promise<void> {
    await this.turnEditingOn();
    await this.chooser.openFrom(this.section(sectionName));
    await this.chooser.choose(type);
  }

  activityLink(name: string): Locator {
    return this.page.getByRole('link', { name: literal(name) }).first();
  }

  /**
   * Manual completion toggle next to an activity. Its visible text is "Mark as done" / "Done"
   * and its accessible name includes the activity ("Mark <name> as done"), so filtering on both
   * targets the right activity without positional selectors.
   */
  completionButton(activityName: string): Locator {
    return this.page
      .getByRole('button', { name: literal(activityName) })
      .filter({ hasText: /Mark as done|Done/ });
  }

  async markDone(activityName: string): Promise<void> {
    const button = this.completionButton(activityName);
    await expect(button).toHaveText(/Mark as done/);
    await button.click();
    await expect(button).toHaveText(/Done/);
    await expect(button).not.toHaveText(/Mark as done/);
  }
}

/** /course/edit.php - course settings form. */
export class CourseSettingsPage extends BasePage {
  readonly fullname: Locator;
  readonly shortname: Locator;

  constructor(page: Page) {
    super(page);
    this.fullname = page.getByLabel('Course full name');
    this.shortname = page.getByLabel('Course short name');
  }

  async goto(courseId: number): Promise<void> {
    await this.page.goto(`/course/edit.php?id=${courseId}`);
  }

  async expectValues(fullname: string, shortname: string): Promise<void> {
    await expect(this.fullname).toHaveValue(fullname);
    await expect(this.shortname).toHaveValue(shortname);
  }
}

/** /course/search.php - the public course search, which also prints each course's category. */
export class CourseSearchPage extends BasePage {
  async search(text: string): Promise<void> {
    await this.page.goto(`/course/search.php?search=${encodeURIComponent(text)}`);
  }

  result(fullname: string): Locator {
    return this.page
      .getByRole('listitem')
      .filter({ has: this.page.getByRole('link', { name: fullname, exact: true }) });
  }

  async expectResult(fullname: string, categoryName: string): Promise<void> {
    const result = this.result(fullname);
    await expect(result.getByRole('link', { name: fullname, exact: true })).toBeVisible();
    await expect(result).toContainText(categoryName);
  }
}

/** /user/index.php - participants list and the "Enrol users" dialog. */
export class ParticipantsPage extends BasePage {
  readonly enrolDialog: Locator;

  constructor(page: Page) {
    super(page);
    this.enrolDialog = page.getByRole('dialog', { name: 'Enrol users' });
  }

  async goto(courseId: number): Promise<void> {
    await this.page.goto(`/user/index.php?id=${courseId}`);
  }

  async enrolUser(search: string, optionText: string | RegExp, role = 'Student'): Promise<void> {
    await this.page.getByRole('button', { name: 'Enrol users' }).first().click();
    await expect(this.enrolDialog).toBeVisible();
    await this.enrolDialog.getByPlaceholder('Search').fill(search);
    // Results come from an AJAX search; the option appearing is the synchronisation point.
    await this.page.getByRole('option', { name: optionText }).click();
    await this.enrolDialog.getByLabel('Assign role').selectOption({ label: role });
    await this.enrolDialog.getByRole('button', { name: 'Enrol users' }).click();
    await expect(this.enrolDialog).toBeHidden();
  }

  participantRow(fullname: string): Locator {
    return this.page.getByRole('row').filter({ hasText: fullname });
  }

  async expectParticipant(fullname: string, role: string): Promise<void> {
    await expect(this.participantRow(fullname)).toContainText(role);
  }
}
