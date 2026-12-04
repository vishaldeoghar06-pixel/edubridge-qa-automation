import { expect } from '@playwright/test';
import { FormValidation } from '../components/form-validation.js';
import { NavigationDrawer } from '../components/navigation-drawer.js';
import { UserMenu } from '../components/user-menu.js';

/** Shared plumbing for every Moodle page: the components present on all pages. */
export class BasePage {
  userMenu;
  nav;
  validation;

  constructor(page) {
    this.page = page;
    this.userMenu = new UserMenu(page);
    this.nav = new NavigationDrawer(page);
    this.validation = new FormValidation(page);
  }

  /** Main page heading (Moodle renders exactly one h1 per page). */
  get heading() {
    return this.page.getByRole('heading', { level: 1 });
  }

  /**
   * Moodle's permission / access errors. Different code paths produce different wording, so
   * all of them are accepted - what matters is that one of them is shown instead of the page.
   */
  get accessDenied() {
    return this.page.getByText(
      /do not currently have permissions to do that|Access denied|Section error|You cannot enrol yourself in this course/i,
    );
  }

  async expectAccessDenied() {
    await expect(this.accessDenied.first()).toBeVisible();
  }
}
