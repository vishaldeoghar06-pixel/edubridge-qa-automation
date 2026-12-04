import { randomBytes } from 'node:crypto';
import { env } from './env';

/** Prefix shared by every record this framework creates; the cleanup sweeper keys on it. */
export const DATA_PREFIX = 'EBQA';

/**
 * One id per test run. CI sets RUN_ID per shard (e.g. `${run_id}-${attempt}-s2`) so shards
 * running in parallel never see each other's data. Locally a short random id is generated.
 * Playwright evaluates the config in every worker process, so the generated value is pinned in
 * process.env on first read to keep it identical across workers.
 */
function resolveRunId(): string {
  const fromEnv = env.RUN_ID || process.env.RUN_ID;
  if (fromEnv) return sanitise(fromEnv);
  const generated = `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;
  process.env.RUN_ID = generated;
  return generated;
}

function sanitise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);
}

export const runId = resolveRunId();

let counter = 0;

/**
 * Collision-free identifier: run id + worker index + per-process counter + random suffix.
 * Lowercase alphanumerics only, so it is valid in Moodle usernames, short names and emails.
 */
export function uniqueId(workerIndex: number): string {
  counter += 1;
  return `${DATA_PREFIX.toLowerCase()}${runId}w${workerIndex}n${counter}${randomBytes(2).toString('hex')}`;
}

/** Marker every human-readable name carries, e.g. "EBQA[k3x9a1b2] Algebra 101". */
export const runMarker = `${DATA_PREFIX}[${runId}]`;
