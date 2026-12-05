import { expect } from '@playwright/test';
import { ActivityChooser } from '../components/ActivityChooser.js';
import { BasePage } from './BasePage.js';

/** Page object for a Moodle course view (/course/view.php?id=...) and course actions. */
export class CoursePage extends BasePage {
  constructor(page) {
    super(page);
    this.activityChooser = new ActivityChooser(page);
    this.editModeSwitch = page.getByRole('checkbox', { name: 'Edit mode' });
  }

  async goto(courseId) {
    await super.goto(`/course/view.php?id=${courseId}`);
  }

  async expectCourseHeading(fullname) {
    await expect(this.page.getByRole('heading', { name: fullname })).toBeVisible();
  }

  /** Verify full name, short name, and category on the Course settings page. */
  async expectCourseSettings(courseId, { fullname, shortname, categoryName }) {
    await super.goto(`/course/edit.php?id=${courseId}`);
    await expect(this.page.getByRole('textbox', { name: 'Course full name' })).toHaveValue(
      fullname,
    );
    await expect(this.page.getByRole('textbox', { name: 'Course short name' })).toHaveValue(
      shortname,
    );
    await expect(
      this.page.getByRole('listbox', { name: 'Selected items:' }).getByRole('option', {
        name: categoryName,
      }),
    ).toBeVisible();
  }

  async enableEditMode() {
    if (!(await this.editModeSwitch.isChecked())) {
      await this.editModeSwitch.click();
    }
  }

  async openActivity(activityName) {
    await this.page.getByRole('link', { name: activityName }).first().click();
  }

  async openAnnouncements() {
    await this.openActivity('Announcements');
  }

  async openGrades() {
    await this.page
      .getByRole('menuitem', { name: 'Grades' })
      .or(this.page.getByRole('link', { name: 'Grades' }))
      .first()
      .click();
  }

  /** Manually enrol a user on the Participants page via the Enrol users modal. */
  async enrolUserInUI(courseId, searchText, roleLabel = 'Student') {
    await super.goto(`/user/index.php?id=${courseId}`);
    await this.page.getByRole('button', { name: 'Enrol users' }).first().click();

    const modal = this.page.getByRole('dialog');
    const userInput = modal.getByPlaceholder('Search');
    await userInput.fill(searchText);
    const suggestion = modal.getByRole('option', { name: new RegExp(searchText, 'i') }).first();
    await expect(suggestion).toBeVisible();
    await suggestion.click();

    await modal.getByLabel('Assign role').selectOption({ label: roleLabel });
    await modal.getByRole('button', { name: 'Enrol users' }).click();
    await expect(this.page.getByRole('table').getByText(searchText).first()).toBeVisible();
  }

  /** Click "Mark as done" on an activity and wait for the button to switch to "Done". */
  async markActivityAsDone(activityName) {
    const escaped = activityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doneButton = this.page
      .getByRole('button', {
        name: new RegExp(`Mark ${escaped} as done|Mark as done`, 'i'),
      })
      .first();
    const markedButton = this.page
      .getByRole('button', { name: new RegExp(`${escaped} is marked as done|^Done$`, 'i') })
      .first();

    // Retry clicking if Moodle's RequireJS completion toggle script was still attaching on first load.
    await expect(async () => {
      if (await doneButton.isVisible()) {
        await doneButton.click();
      }
      await expect(markedButton).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
  }
}
