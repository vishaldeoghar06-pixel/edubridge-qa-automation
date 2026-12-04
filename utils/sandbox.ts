import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { env } from './env';

export const AUTH_DIR = path.resolve(__dirname, '..', '.auth');
export const PROVISION_FILE = path.join(AUTH_DIR, 'provision.json');
export const storageStatePath = (role: string): string => path.join(AUTH_DIR, `${role}.json`);

const ProvisionStateSchema = z.object({
  baseUrl: z.string(),
  adminToken: z.string().min(1),
  serviceShortname: z.string(),
  provisionedAt: z.string(),
});
export type ProvisionState = z.infer<typeof ProvisionStateSchema>;

/**
 * Raised when evidence says the sandbox was wiped under us (it resets on the hour).
 * The message tells the reader what happened and what to do, instead of a cryptic
 * "invalidtoken" or a locator timeout three steps later.
 */
export class SandboxResetError extends Error {
  constructor(detail: string) {
    super(
      `Moodle sandbox appears to have been reset during the run (${detail}). ` +
        `The public sandbox wipes all data on the hour. Re-run provisioning ` +
        `(npm run provision) and the tests; data created before the reset is already gone, ` +
        `so no manual cleanup is needed.`,
    );
    this.name = 'SandboxResetError';
  }
}

export function writeProvisionState(state: ProvisionState): void {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(PROVISION_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

export function readProvisionState(): ProvisionState | undefined {
  if (env.MOODLE_ADMIN_TOKEN) {
    return {
      baseUrl: env.MOODLE_BASE_URL,
      adminToken: env.MOODLE_ADMIN_TOKEN,
      serviceShortname: 'external',
      provisionedAt: 'from-env',
    };
  }
  if (!fs.existsSync(PROVISION_FILE)) return undefined;
  const parsed = ProvisionStateSchema.safeParse(
    JSON.parse(fs.readFileSync(PROVISION_FILE, 'utf8')),
  );
  if (!parsed.success || parsed.data.baseUrl !== env.MOODLE_BASE_URL) return undefined;
  return parsed.data;
}

export function requireProvisionState(): ProvisionState {
  const state = readProvisionState();
  if (!state) {
    throw new Error(
      'No admin API token found. Run the provisioning project first (npm run provision), ' +
        'or set MOODLE_ADMIN_TOKEN.',
    );
  }
  return state;
}

/** Minutes until the next hourly reset (sandbox resets at hh:00 UTC). */
export function minutesUntilReset(now: Date = new Date()): number {
  return 60 - now.getUTCMinutes() - (now.getUTCSeconds() > 0 ? 1 : 0);
}

export function isPublicSandbox(): boolean {
  return /sandbox\.moodledemo\.net/.test(env.MOODLE_BASE_URL);
}
