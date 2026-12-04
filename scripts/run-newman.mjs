// Runs the Postman collection with Newman. Secrets come from the environment / provisioning
// output and are passed as --env-var, so the committed environment file holds no secrets.
import { execFileSync } from 'node:child_process';
import { env } from '../utils/env.js';
import { runId } from '../utils/run-id.js';
import { requireProvisionState } from '../utils/sandbox.js';

const { adminToken } = requireProvisionState();
const vars = {
  baseUrl: env.MOODLE_BASE_URL,
  adminUsername: env.MOODLE_ADMIN_USERNAME,
  adminToken,
  studentUsername: env.MOODLE_STUDENT_USERNAME,
  studentPassword: env.MOODLE_STUDENT_PASSWORD,
  generatedPassword: env.MOODLE_GENERATED_USER_PASSWORD,
  studentRoleId: String(env.MOODLE_ROLE_STUDENT_ID),
  runId: `${runId}pm`,
};

const args = [
  'run',
  'postman/edubridge-moodle.postman_collection.json',
  '-e',
  'postman/edubridge-moodle.postman_environment.json',
  ...Object.entries(vars).flatMap(([k, v]) => ['--env-var', `${k}=${v}`]),
  '--reporters',
  'cli,htmlextra,junit',
  '--reporter-htmlextra-export',
  'newman/newman-report.html',
  '--reporter-htmlextra-skipSensitiveData',
  '--reporter-junit-export',
  'newman/newman-junit.xml',
];
// No --bail: the cleanup requests at the end must run even when an earlier check fails.
execFileSync('npx', ['newman', ...args], { stdio: 'inherit' });
