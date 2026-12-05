import fs from 'node:fs';
import path from 'node:path';
import { env } from './env.js';

const AUTH_DIR = path.resolve('.auth');
const PROVISION_FILE = path.join(AUTH_DIR, 'provision.json');

/** Return the storageState path for a built-in role ('admin' | 'teacher' | 'student'). */
export function authStatePath(role) {
  return path.join(AUTH_DIR, `${role}.json`);
}

/** Save provisioning details (such as the generated admin token) into .auth/provision.json. */
export function saveProvisionState(data) {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(PROVISION_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
}

/** Read .auth/provision.json if it exists, or return null. */
export function readProvisionState() {
  if (!fs.existsSync(PROVISION_FILE)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(PROVISION_FILE, 'utf8'));
}

/**
 * Get the admin token from MOODLE_ADMIN_TOKEN or from .auth/provision.json.
 * Throws a clear error if provisioning has not run yet.
 */
export function getAdminToken() {
  if (env.MOODLE_ADMIN_TOKEN) {
    return env.MOODLE_ADMIN_TOKEN;
  }
  const state = readProvisionState();
  if (state?.adminToken) {
    return state.adminToken;
  }
  throw new Error(
    'No Moodle admin token found. Run `npm run provision` first or set MOODLE_ADMIN_TOKEN in .env.',
  );
}

/**
 * The public Moodle sandbox resets every hour on the hour (:00).
 * Refuse to start provisioning in the final minutes before the reset so a run is not wiped mid-way.
 */
export function assertNotNearHourlyReset() {
  if (!env.MOODLE_BASE_URL.includes('sandbox.moodledemo.net')) {
    return;
  }
  if (env.RESET_GUARD_MINUTES <= 0) {
    return;
  }
  const minute = new Date().getUTCMinutes();
  const minutesLeft = 60 - minute;
  if (minutesLeft <= env.RESET_GUARD_MINUTES) {
    throw new Error(
      `Public sandbox resets in ~${minutesLeft} minute(s). Wait until after :00 or set RESET_GUARD_MINUTES=0.`,
    );
  }
}
