import type { APIRequestContext, Page } from '@playwright/test';
import { MoodleClient } from '../api/moodle-client';
import { MoodleApi } from '../api/moodle-api';
import { MoodleTokenRequestError } from '../api/errors';
import { LoginPage } from '../pages/login-page';
import { AdminSettingsPage, ExternalServicesPage, TokensPage } from '../pages/admin-pages';
import { credentialsFor, env } from './env';
import {
  isPublicSandbox,
  minutesUntilReset,
  readProvisionState,
  writeProvisionState,
} from './sandbox';
import { REQUIRED_FUNCTIONS, SERVICE_NAME, SERVICE_SHORTNAME } from './required-functions';

export interface ProvisionResult {
  /** True when a stored token already had every function and nothing was touched. */
  skipped: boolean;
  changes: string[];
  missingFunctions: string[];
}

/**
 * Prepares a blank Moodle for API-driven testing. Idempotent: every step checks current state
 * first, and when the stored token already exposes every required function nothing is touched.
 *
 *  1. Enable "web services for mobile devices": Moodle switches on web services, the REST
 *     protocol and the built-in moodle_mobile_app service as a side effect.
 *  2. Make sure "Enable web services" is on (covers sites where it was switched off separately).
 *  3. Create the custom external service with a short name (so /login/token.php can issue tokens).
 *  4. Add any missing functions to it.
 *  5. Get the admin token from /login/token.php, falling back to the admin token screen.
 *  6. Prove the token works over REST, then write .auth/provision.json (git-ignored, mode 600).
 */
export class Provisioner {
  constructor(
    private readonly page: Page,
    private readonly request: APIRequestContext,
  ) {}

  async missingFunctions(token: string): Promise<string[]> {
    const api = new MoodleApi(new MoodleClient(this.request, env.MOODLE_BASE_URL, token));
    const info = await api.siteInfo();
    const available = new Set(info.functions.map((f) => f.name));
    return REQUIRED_FUNCTIONS.filter((fn) => !available.has(fn));
  }

  async run(): Promise<ProvisionResult> {
    const existing = readProvisionState();
    if (existing) {
      const missing = await this.missingFunctions(existing.adminToken).catch(() => ['<rejected>']);
      if (!missing.length) return { skipped: true, changes: [], missingFunctions: [] };
    }
    this.assertNotTooCloseToReset();

    const changes: string[] = [];
    const admin = credentialsFor('admin');
    const login = new LoginPage(this.page);
    await login.goto();
    await login.loginAndWaitForDashboard(admin);

    const settings = new AdminSettingsPage(this.page);
    if (await settings.ensureChecked('mobilesettings', 'Enable web services for mobile devices')) {
      changes.push('enabled mobile web services (web services + REST + moodle_mobile_app)');
    }
    if (await settings.ensureChecked('optionalsubsystems', 'Enable web services')) {
      changes.push('enabled web services');
    }

    const services = new ExternalServicesPage(this.page);
    if (await services.ensureService(SERVICE_NAME, SERVICE_SHORTNAME)) {
      changes.push(`created service ${SERVICE_SHORTNAME}`);
    }
    const added = await services.ensureFunctions(SERVICE_NAME, REQUIRED_FUNCTIONS);
    if (added.length) changes.push(`added ${added.length} function(s)`);

    const token = await this.adminToken(admin.username, admin.password);
    const missingFunctions = await this.missingFunctions(token);
    if (!missingFunctions.length) {
      writeProvisionState({
        baseUrl: env.MOODLE_BASE_URL,
        adminToken: token,
        serviceShortname: SERVICE_SHORTNAME,
        provisionedAt: new Date().toISOString(),
      });
    }
    return { skipped: false, changes, missingFunctions };
  }

  private async adminToken(username: string, password: string): Promise<string> {
    try {
      return await MoodleClient.requestToken(
        this.request,
        env.MOODLE_BASE_URL,
        username,
        password,
        SERVICE_SHORTNAME,
      );
    } catch (error: unknown) {
      if (!(error instanceof MoodleTokenRequestError)) throw error;
      // Some configurations refuse token.php for administrators; use the admin token screen.
      return new TokensPage(this.page).create(SERVICE_NAME, username, /Admin User/);
    }
  }

  private assertNotTooCloseToReset(): void {
    if (!isPublicSandbox() || env.RESET_GUARD_MINUTES === 0) return;
    const left = minutesUntilReset();
    if (left < env.RESET_GUARD_MINUTES) {
      throw new Error(
        `Only ${left} min until the sandbox's hourly reset: provisioning now would be wiped ` +
          `mid-run. Start after hh:00, or set RESET_GUARD_MINUTES=0 to override.`,
      );
    }
  }
}
