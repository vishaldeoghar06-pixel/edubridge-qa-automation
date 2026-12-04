import { expect } from '@playwright/test';

/**
 * "Add an activity or resource" modal. Moodle 4.4+ puts it behind an "Add content" menu;
 * earlier 4.x versions open it straight from the section button. Both entry points are
 * supported so the same page object works against the sandbox and a pinned Docker version.
 */
export class ActivityChooser {
  dialog;

  constructor(page) {
    this.page = page;
    this.dialog = page.getByRole('dialog', { name: /Add an activity or resource/i });
  }

  async openFrom(section) {
    const direct = section.getByRole('button', { name: /Add an activity or resource/i });
    const addContent = section.getByRole('button', { name: 'Add content' });
    await direct.or(addContent).first().click();
    const menuEntry = this.page.getByRole('menuitem', { name: /Activity or resource/i });
    await expect(this.dialog.or(menuEntry).first()).toBeVisible();
    if (await menuEntry.isVisible()) await menuEntry.click();
    await expect(this.dialog).toBeVisible();
  }

  async choose(type) {
    await this.dialog.getByRole('textbox', { name: /Search/i }).fill(type);
    const option = this.dialog
      .getByRole('link', {
        name: `Add a new ${type}`,
      })
      .or(
        this.dialog.getByRole('button', {
          name: `Add a new ${type}`,
        }),
      )
      .or(this.dialog.getByRole('menuitem', { name: type, exact: true }));
    await option.first().click();
  }
}
