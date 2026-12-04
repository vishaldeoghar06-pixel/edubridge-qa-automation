import { expect, type Locator, type Page } from '@playwright/test';
import { FormValidation } from '../components/form-validation';
import { NavigationDrawer } from '../components/navigation-drawer';
import { UserMenu } from '../components/user-menu';

/** Shared plumbing for every Moodle page: the components present on all pages. */
export abstract class BasePage {
  readonly userMenu: UserMenu;
  readonly nav: NavigationDrawer;
  readonly validation: FormValidation;

  constructor(readonly page: Page) {
    this.userMenu = new UserMenu(page);
    this.nav = new NavigationDrawer(page);
    this.validation = new FormValidation(page);
  }

  /** Main page heading (Moodle renders exactly one h1 per page). */
  get heading(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  /**
   * Moodle's permission / access errors. Different code paths produce different wording, so
   * all of them are accepted - what matters is that one of them is shown instead of the page.
   */
  get accessDenied(): Locator {
    return this.page.getByText(
      /do not currently have permissions to do that|Access denied|Section error|You cannot enrol yourself in this course/i,
    );
  }

  async expectAccessDenied(): Promise<void> {
    await expect(this.accessDenied.first()).toBeVisible();
  }
}
