import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';

/**
 * Site-administration screens used only by the provisioning project. Every method checks the
 * current state before changing it, which is what makes provisioning idempotent.
 */
export class AdminSettingsPage extends BasePage {
  readonly save: Locator;

  constructor(page: Page) {
    super(page);
    this.save = page.getByRole('button', { name: 'Save changes' });
  }

  async openSection(section: string): Promise<void> {
    await this.page.goto(`/admin/settings.php?section=${section}`);
    await expect(this.save).toBeVisible();
  }

  /** Ensures a checkbox setting is on; returns true when it had to be changed. */
  async ensureChecked(section: string, label: string): Promise<boolean> {
    await this.openSection(section);
    const checkbox = this.page.getByRole('checkbox', { name: label, exact: true });
    if (await checkbox.isChecked()) return false;
    await checkbox.check();
    await this.save.click();
    await expect(this.page.getByText('Changes saved')).toBeVisible();
    await this.openSection(section);
    await expect(checkbox).toBeChecked();
    return true;
  }
}

export class ExternalServicesPage extends BasePage {
  async gotoList(): Promise<void> {
    await this.page.goto('/admin/settings.php?section=externalservices');
  }

  serviceRow(name: string): Locator {
    return this.page.getByRole('row').filter({ hasText: name });
  }

  /** Creates the custom service unless a row with that name already exists. */
  async ensureService(name: string, shortname: string): Promise<boolean> {
    await this.gotoList();
    if ((await this.serviceRow(name).count()) > 0) return false;
    await this.page.goto('/admin/webservice/service.php?id=0');
    await this.page.getByLabel('Name', { exact: true }).fill(name);
    await this.page.getByLabel('Short name').fill(shortname);
    await this.page.getByRole('checkbox', { name: 'Enabled', exact: true }).check();
    await this.page.getByRole('checkbox', { name: 'Authorised users only' }).uncheck();
    await this.page.getByRole('button', { name: 'Add service' }).click();
    await expect(this.page).toHaveURL(/service_functions\.php/);
    return true;
  }

  async gotoFunctions(name: string): Promise<void> {
    await this.gotoList();
    await this.serviceRow(name).getByRole('link', { name: 'Functions' }).click();
    await expect(this.page).toHaveURL(/service_functions\.php/);
  }

  /** Adds whichever of `functions` the service does not have yet. Returns the ones added. */
  async ensureFunctions(name: string, functions: readonly string[]): Promise<string[]> {
    await this.gotoFunctions(name);
    const table = this.page.getByRole('table');
    const present = (await table.count()) > 0 ? await table.first().innerText() : '';
    const missing = functions.filter((fn) => !present.includes(fn));
    if (!missing.length) return [];

    await this.page.getByRole('link', { name: 'Add functions' }).click();
    // The "Name" field is a Moodle autocomplete that hides the native <select multiple>; the
    // enhanced widget has no per-option roles until you type, and selecting ~20 functions by
    // typing is slow and brittle. The hidden select is the real form field Moodle submits, so it
    // is set directly. CSS is used because a hidden control has no accessible name to query.
    // eslint-disable-next-line playwright/no-raw-locators -- hidden native select, see above
    const select = this.page.locator('select[name="fids[]"]');
    const notFound = await select.evaluate((element, wanted) => {
      const el = element as HTMLSelectElement;
      const options = Array.from(el.options);
      const unresolved: string[] = [];
      for (const fn of wanted) {
        const option = options.find(
          (o) => o.text.trim().startsWith(`${fn}:`) || o.text.trim() === fn,
        );
        if (option) option.selected = true;
        else unresolved.push(fn);
      }
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return unresolved;
    }, missing);
    if (notFound.length)
      throw new Error(`Functions not available on this Moodle: ${notFound.join(', ')}`);
    await this.page.getByRole('button', { name: 'Add functions' }).click();
    await this.gotoFunctions(name);
    for (const fn of missing) await expect(this.page.getByRole('table').first()).toContainText(fn);
    return missing;
  }
}

/** /admin/webservice/tokens.php - manual token creation, used only if token.php refuses the admin. */
export class TokensPage extends BasePage {
  async create(serviceName: string, userSearch: string, userOption: RegExp): Promise<string> {
    await this.page.goto('/admin/webservice/tokens.php?action=create');
    await this.page.getByRole('combobox', { name: /User/ }).fill(userSearch);
    await this.page.getByRole('option', { name: userOption }).click();
    await this.page.getByLabel('Service').selectOption({ label: serviceName });
    await this.page.getByRole('button', { name: 'Save changes' }).click();
    // Moodle 4.3+ shows a new token exactly once, as plain text in a notification.
    const token = this.page.getByText(/^[0-9a-f]{32}$/).first();
    await expect(token).toBeVisible();
    return (await token.innerText()).trim();
  }
}
