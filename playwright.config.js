import { defineConfig, devices } from '@playwright/test';
import { env } from './utils/env.js';
import { runId } from './utils/run-id.js';

/** @type {import('@playwright/test').ReporterDescription[]} */
const reporters = [
  ['list'],
  ['html', { open: 'never', outputFolder: 'playwright-report' }],
  ['allure-playwright', { resultsDir: 'allure-results' }],
];

// Add blob reporter on CI so sharded runs can be merged into one HTML report.
if (env.CI) {
  reporters.push(['blob', { outputDir: 'blob-report' }]);
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: env.CI,
  retries: env.CI ? 2 : 0,
  workers: env.WORKERS ?? (env.CI ? 2 : undefined),
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: reporters,
  metadata: {
    runId,
    target: env.MOODLE_BASE_URL,
  },
  use: {
    baseURL: env.MOODLE_BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  projects: [
    // 1. Prepare Moodle sandbox (web services, REST protocol, external service, admin token).
    {
      name: 'provision',
      testMatch: /setup\/provision\.setup\.js/,
      teardown: 'cleanup-verify',
      use: { ...devices['Desktop Chrome'] },
    },
    // Runs after UI/API suites to sweep and prove no run data was left behind.
    {
      name: 'cleanup-verify',
      testMatch: /setup\/cleanup\.teardown\.js/,
    },

    // 2. Log in once per role and save storageState files under .auth/.
    {
      name: 'auth-setup',
      testMatch: /setup\/auth\.setup\.js/,
      dependencies: ['provision'],
      use: { ...devices['Desktop Chrome'] },
    },

    // 3. UI suites across Chromium, Firefox, and WebKit.
    {
      name: 'chromium',
      testDir: './tests/ui',
      dependencies: ['auth-setup'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testDir: './tests/ui',
      dependencies: ['auth-setup'],
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testDir: './tests/ui',
      dependencies: ['auth-setup'],
      use: { ...devices['Desktop Safari'] },
    },

    // 4. Moodle Web Services REST API suite.
    {
      name: 'api',
      testDir: './tests/api',
      dependencies: ['auth-setup'],
    },

    // 5. AI Study Assistant suite (independent of Moodle, generates evaluation report in teardown).
    {
      name: 'ai',
      testDir: './tests/ai',
      testIgnore: /\.teardown\.js/,
      teardown: 'ai-report',
      timeout: 120_000,
    },
    {
      name: 'ai-report',
      testDir: './tests/ai',
      testMatch: /ai-report\.teardown\.js/,
    },
  ],
});
