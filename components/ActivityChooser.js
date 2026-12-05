/** Reusable component for Moodle's "Add an activity or resource" modal. */
export class ActivityChooser {
  constructor(page) {
    this.page = page;
    this.addActivityButton = page.getByRole('button', { name: /Add an activity or resource/i });
    this.searchInput = page.getByPlaceholder('Search');
  }

  /** Open the chooser modal in the first course section and pick an activity by name. */
  async addActivity(activityName) {
    await this.addActivityButton.first().click();
    await this.searchInput.fill(activityName);
    await this.page
      .getByRole('link', { name: new RegExp(activityName, 'i') })
      .first()
      .click();
  }
}
