import { defineConfig, devices } from '@playwright/test';
import { env } from './utils/env.js';
import { runId } from './utils/run-id.js';

const isCI = env.CI;
/** @type {import('@playwright/test').ReporterDescription[]} */
const reporters = [
  ['list'],
  ['html', { open: 'never', outputFolder: 'playwright-report' }],
  [
    'allure-playwright',
    {
      resultsDir: 'allure-results',
      environmentInfo: { baseURL: env.MOODLE_BASE_URL, runId, aiMode: env.AI_MODE },
    },
  ],
];
if (isCI) {
  // Each shard writes a blob; a later CI job merges them into one HTML report.
  reporters.push(['blob', { outputDir: 'blob-report' }], ['github']);
}
const uiDependencies = ['auth-setup'];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: env.WORKERS ?? (isCI ? 2 : undefined),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: reporters,
  metadata: { runId, target: env.MOODLE_BASE_URL },
  use: {
    baseURL: env.MOODLE_BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    testIdAttribute: 'data-testid',
  },
  projects: [
    // 1. Prepare a blank (freshly reset) Moodle: web services, REST, custom service, admin token.
    {
      name: 'provision',
      testMatch: /setup\/provision\.setup\.js/,
      teardown: 'cleanup-verify',
      use: { ...devices['Desktop Chrome'] },
    },
    // Runs after everything that depends on provisioning: sweeps and proves no run data is left.
    { name: 'cleanup-verify', testMatch: /setup\/cleanup\.teardown\.js/ },
    // 2. One stored login per role, reused by the UI projects.
    {
      name: 'auth-setup',
      testMatch: /setup\/auth\.setup\.js/,
      dependencies: ['provision'],
      use: { ...devices['Desktop Chrome'] },
    },
    // 3. UI suites.
    {
      name: 'chromium',
      testDir: './tests/ui',
      dependencies: uiDependencies,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testDir: './tests/ui',
      dependencies: uiDependencies,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testDir: './tests/ui',
      dependencies: uiDependencies,
      use: { ...devices['Desktop Safari'] },
    },
    // 4. Moodle Web Services API - no browser needed, only the admin token.
    { name: 'api', testDir: './tests/api', dependencies: ['auth-setup'] },
    // 5. AI Study Assistant - independent of Moodle; the evaluation report is built in teardown.
    {
      name: 'ai',
      testDir: './tests/ai',
      testIgnore: /\.teardown\.js/,
      teardown: 'ai-report',
      timeout: 120_000,
    },
    { name: 'ai-report', testDir: './tests/ai', testMatch: /ai-report\.teardown\.js/ },
  ],
});
