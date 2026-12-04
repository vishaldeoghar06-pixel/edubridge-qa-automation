import type { Page } from '@playwright/test';

/**
 * Moodle shows "user tours" (guided pop-ups with a backdrop) the first time a user visits the
 * dashboard or a course page. They can appear at any moment and intercept clicks, and new users
 * created by the factory always see them. Instead of sprinkling "close the tour if present"
 * checks through the tests, a Playwright locator handler dismisses one whenever it would block
 * an action. No waiting, no conditionals in tests.
 */
export async function registerOverlayHandlers(page: Page): Promise<void> {
  const tourEnd = page.getByRole('button', { name: /^(End tour|Skip tour)$/ });
  await page.addLocatorHandler(tourEnd.first(), async () => {
    await tourEnd.first().click();
  });
}
