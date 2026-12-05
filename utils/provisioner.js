import { expect } from '@playwright/test';
import { MoodleApi } from '../api/moodle-api.js';
import { MoodleClient } from '../api/moodle-client.js';
import { TokenResponseSchema } from '../api/schemas.js';
import { LoginPage } from '../pages/LoginPage.js';
import { env, getCredentials } from './env.js';
import { assertNotNearHourlyReset, readProvisionState, saveProvisionState } from './sandbox.js';

const SERVICE_NAME = 'EduBridge QA';
const SERVICE_SHORTNAME = 'edubridge_qa';

const REQUIRED_FUNCTIONS = [
  'core_webservice_get_site_info',
  'core_course_create_courses',
  'core_course_delete_courses',
  'core_course_get_courses_by_field',
  'core_course_get_contents',
  'core_course_get_categories',
  'core_user_create_users',
  'core_user_delete_users',
  'core_user_get_users',
  'enrol_manual_enrol_users',
  'enrol_manual_unenrol_users',
  'core_enrol_get_enrolled_users',
  'mod_assign_get_assignments',
];

/**
 * Idempotent Moodle sandbox provisioner.
 * Safe to run multiple times: if a valid admin token already exists, it skips the UI steps.
 */
export class Provisioner {
  constructor(page, request) {
    this.page = page;
    this.request = request;
    this.baseUrl = env.MOODLE_BASE_URL;
  }

  async run() {
    assertNotNearHourlyReset();

    // 1. Fast path: reuse existing token if Moodle still accepts it.
    const existingToken = env.MOODLE_ADMIN_TOKEN || readProvisionState()?.adminToken;
    if (existingToken && (await this.isTokenValid(existingToken))) {
      saveProvisionState({
        baseUrl: this.baseUrl,
        adminToken: existingToken,
        service: SERVICE_SHORTNAME,
      });
      return { skipped: true, adminToken: existingToken };
    }

    // 2. Log in as admin via the UI to configure web services.
    const admin = getCredentials('admin');
    const loginPage = new LoginPage(this.page);
    await loginPage.goto();
    await loginPage.login(admin.username, admin.password);
    await expect(this.page).toHaveURL(/\/my\//);

    // 3. Enable Web services + REST protocol + external service + functions.
    await this.enableWebServices();
    await this.enableRestProtocol();
    const serviceId = await this.ensureExternalService();
    await this.ensureServiceFunctions(serviceId);

    // 4. Obtain and verify an admin token.
    const token = await this.fetchAdminToken(admin.username, admin.password);
    const valid = await this.isTokenValid(token);
    if (!valid) {
      throw new Error('Provisioning finished, but the generated admin token was rejected.');
    }

    saveProvisionState({
      baseUrl: this.baseUrl,
      adminToken: token,
      service: SERVICE_SHORTNAME,
    });
    return { skipped: false, adminToken: token };
  }

  async isTokenValid(token) {
    try {
      const api = new MoodleApi(new MoodleClient(this.request, this.baseUrl, token));
      const info = await api.getSiteInfo();
      const enabled = new Set((info.functions || []).map((f) => f.name));
      return REQUIRED_FUNCTIONS.every((fn) => enabled.has(fn));
    } catch {
      return false;
    }
  }

  async enableWebServices() {
    await this.page.goto('/admin/settings.php?section=optionalsubsystems');
    const wsCheckbox = this.page.getByRole('checkbox', {
      name: 'Enable web services',
      exact: true,
    });
    const mobileCheckbox = this.page.getByRole('checkbox', {
      name: /Enable web services for mobile devices/i,
    });
    let changed = false;
    if (!(await wsCheckbox.isChecked())) {
      await wsCheckbox.check();
      changed = true;
    }
    if ((await mobileCheckbox.count()) > 0 && !(await mobileCheckbox.isChecked())) {
      await mobileCheckbox.check();
      changed = true;
    }
    if (changed) {
      await this.page.getByRole('button', { name: 'Save changes' }).click();
    }
  }

  async enableRestProtocol() {
    await this.page.goto('/admin/settings.php?section=webserviceprotocols');
    const restRow = this.page.getByRole('row', { name: /REST protocol/i });
    const enableLink = restRow.getByRole('link', { name: /Enable/i });
    if ((await enableLink.count()) > 0) {
      await enableLink.first().click();
    }
  }

  async ensureExternalService() {
    await this.page.goto('/admin/settings.php?section=externalservices');
    const existingRow = this.page.getByRole('row', { name: new RegExp(SERVICE_NAME, 'i') });

    if ((await existingRow.count()) === 0) {
      await this.page.goto('/admin/webservice/service.php?id=0');
      await this.page.getByLabel('Name', { exact: true }).fill(SERVICE_NAME);
      await this.page.getByLabel('Short name', { exact: true }).fill(SERVICE_SHORTNAME);
      const enabledCheckbox = this.page.getByLabel('Enabled', { exact: true });
      if (!(await enabledCheckbox.isChecked())) {
        await enabledCheckbox.check();
      }
      await this.page.getByRole('button', { name: 'Add service' }).click();
      await this.page.goto('/admin/settings.php?section=externalservices');
    }

    const serviceRow = this.page.getByRole('row', { name: new RegExp(SERVICE_NAME, 'i') });
    const functionsLink = serviceRow.getByRole('link', { name: /Functions/i });
    const href = await functionsLink.getAttribute('href');
    const match = href?.match(/id=(\d+)/);
    if (!match) {
      throw new Error(`Could not find service ID for ${SERVICE_NAME}`);
    }
    return match[1];
  }

  async ensureServiceFunctions(serviceId) {
    await this.page.goto(`/admin/webservice/service_functions.php?id=${serviceId}`);
    const pageText = await this.page.getByRole('main').innerText();
    const missing = REQUIRED_FUNCTIONS.filter((fn) => !pageText.includes(fn));
    if (missing.length === 0) {
      return;
    }

    await this.page.getByRole('link', { name: /Add functions/i }).click();
    const combo = this.page.getByRole('combobox', { name: 'Name' });
    const selectedList = this.page.getByRole('listbox', { name: 'Selected items:' });
    const suggestions = this.page.getByRole('listbox', { name: 'Suggestions' });
    for (const fn of missing) {
      await combo.click();
      await combo.fill(fn);
      const option = suggestions
        .getByRole('option', { name: new RegExp(`^${fn}(?::|\\s|$)`, 'i') })
        .first();
      await expect(option).toBeVisible();
      await option.click();
      await expect(selectedList).toContainText(fn);
    }
    await combo.press('Escape');
    await this.page.getByRole('button', { name: 'Add functions' }).last().click();
    await expect(this.page.getByRole('link', { name: /Add functions/i })).toBeVisible();
  }

  async fetchAdminToken(username, password) {
    const response = await this.request.post(`${this.baseUrl}/login/token.php`, {
      form: { username, password, service: SERVICE_SHORTNAME },
    });
    const body = await response.json();
    const parsed = TokenResponseSchema.safeParse(body);
    if (parsed.success) {
      return parsed.data.token;
    }

    // Fallback: create a token from Moodle's Manage tokens page if token.php rejects admin.
    await this.page.goto('/admin/webservice/tokens.php');
    await this.page.getByRole('button', { name: 'Create token' }).click();

    const userCombo = this.page.getByRole('combobox', { name: 'User' });
    await userCombo.fill('Admin');
    const adminOption = this.page.getByRole('option', { name: /Admin User/i }).first();
    await expect(adminOption).toBeVisible();
    await adminOption.click();
    await userCombo.press('Escape');

    await this.page.getByLabel('Service').selectOption({ label: SERVICE_NAME });
    await this.page.getByRole('button', { name: 'Save changes' }).click();

    const tokenLocator = this.page.getByText(/[a-f0-9]{32}/i).first();
    await expect(tokenLocator).toBeVisible();
    const tokenText = await tokenLocator.innerText();
    const match = tokenText.match(/[a-f0-9]{32}/i);
    if (!match) {
      throw new Error(`Could not extract admin token from text: ${tokenText}`);
    }
    return match[0];
  }
}
