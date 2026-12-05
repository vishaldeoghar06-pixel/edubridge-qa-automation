import crypto from 'node:crypto';
import { env } from './env.js';

// One unique ID per test run so test records never collide on the shared sandbox.
export const runId = env.RUN_ID || crypto.randomBytes(3).toString('hex');

let counter = 0;

/**
 * Build a unique short identifier safe for Moodle usernames and course shortnames.
 * Example: ebqa_a1b2c3_w0_1
 */
export function makeUniqueShortName(prefix = 'ebqa', workerIndex = 0) {
  counter += 1;
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${prefix}_${runId}_w${workerIndex}_${counter}_${suffix}`.toLowerCase();
}

/**
 * Build a readable unique display name stamped with the run ID.
 * Example: EBQA[a1b2c3] Course 1
 */
export function makeUniqueTitle(label, workerIndex = 0) {
  counter += 1;
  return `EBQA[${runId}] ${label} w${workerIndex}-${counter}`;
}
