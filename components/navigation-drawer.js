import { expect } from '@playwright/test';

/**
 * Primary navigation bar plus the course index drawer (the left-hand navigation drawer
 * shown on course and activity pages).
 */
export class NavigationDrawer {
  primary;
  courseIndex;

  constructor(page) {
    this.page = page;
    this.primary = page.getByRole('navigation', { name: 'Site navigation' });
    this.courseIndex = page
      .getByRole('navigation', { name: 'Course index' })
      .or(page.getByRole('region', { name: 'Course index' }));
  }

  async goTo(item) {
    await this.primary.getByRole('link', { name: item, exact: true }).click();
  }

  async openCourseIndex() {
    const openButton = this.page.getByRole('button', { name: 'Open course index' });
    // The drawer remembers its state per user; only click when it is currently closed.
    if (await openButton.isVisible()) await openButton.click();
    await expect(this.courseIndex.first()).toBeVisible();
  }

  async openActivityFromIndex(name) {
    await this.openCourseIndex();
    await this.courseIndex.first().getByRole('link', { name, exact: true }).click();
  }
}
