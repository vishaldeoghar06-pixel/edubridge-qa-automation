import fs from 'node:fs';
import path from 'node:path';
import newman from 'newman';
import { env, getCredentials, getGeneratedUserPassword } from '../utils/env.js';
import { runId } from '../utils/run-id.js';
import { getAdminToken } from '../utils/sandbox.js';

const collection = path.resolve('postman/edubridge-moodle.postman_collection.json');
const environment = JSON.parse(
  fs.readFileSync(path.resolve('postman/edubridge-moodle.postman_environment.json'), 'utf8'),
);

const student = getCredentials('student');
const overrides = {
  baseUrl: env.MOODLE_BASE_URL,
  adminToken: getAdminToken(),
  studentUsername: student.username,
  studentPassword: student.password,
  generatedPassword: getGeneratedUserPassword(),
  runId,
};

environment.values = environment.values.map((entry) =>
  entry.key in overrides ? { ...entry, value: overrides[entry.key] } : entry,
);

fs.mkdirSync(path.resolve('newman'), { recursive: true });

newman.run(
  {
    collection,
    environment,
    reporters: ['cli', 'htmlextra'],
    reporter: {
      htmlextra: {
        export: path.resolve('newman/newman-report.html'),
      },
    },
  },
  (err, summary) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    if (summary.run.failures.length > 0) {
      console.error(`Newman finished with ${summary.run.failures.length} failure(s).`);
      process.exit(1);
    }
  },
);
