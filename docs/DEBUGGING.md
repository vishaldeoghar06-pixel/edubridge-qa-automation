# Part F1 – Debugging Challenge & Test Refactoring

## 1. Problems Found in the Junior Engineer's Test

Reviewing the original test reveals **12 distinct issues** across **security**, **test data**, **reliability**, and **maintainability**:

### Security & Environment Configuration

1. **Hardcoded credentials in source code (`'student'`, `'sandbox24'`)**
   - Plaintext credentials committed to git leak secrets and break whenever a target environment changes passwords.
   - Fix: Read role credentials from `.env` via `utils/env.js` (`getCredentials()`), with `.env` listed in `.gitignore`.
2. **Hardcoded production/sandbox URL (`https://sandbox.moodledemo.net/login/index.php`)**
   - Prevents running the same suite against localhost Docker Moodle, staging, or CI service containers.
   - Fix: Configure `use.baseURL` in `playwright.config.js` from `env.MOODLE_BASE_URL` and use relative paths in page objects.

### Test Data & Parallel Isolation

3. **No test-data creation or cleanup (relies on pre-existing sandbox data)**
   - Clicking `.coursename >> nth=0` and `//a[contains(@href,"mod/assign")]` assumes a course with an assignment already exists. After the public Moodle sandbox's hourly `:00` reset—or in a clean CI container—the test fails 100% of the time.
   - Fix: Provision a dedicated course via `factory.course()`, enrol the student via `factory.enrol(...)`, seed an assignment via `seeder.assignment(...)`, and let `factory.cleanup()` delete created records afterward.
4. **Shared mutable state breaks repeat runs**
   - On a second run (or when another user touches the built-in `student` account), the built-in assignment already has a submission, so `"Add submission"` changes to `"Edit submission"` and fails.
   - Fix: Each test gets its own uniquely named course and assignment (`EBQA[<runId>]` from `data/shared/builders.js`).
5. **Unsafe under parallel workers (`workers > 1`)**
   - Multiple workers clicking `.coursename >> nth=0` compete over the exact same course and assignment.
   - Fix: Combine `runId`, `workerIndex`, a sequence counter, and random hex bytes in `utils/run-id.js` so parallel workers never touch each other's courses.

### Reliability & Synchronization

6. **Arbitrary hard sleep (`await page.waitForTimeout(5000)`)**
   - Wastes 5 seconds when Moodle responds quickly, yet still fails on slower CI runners if redirect + TinyMCE initialization takes 6+ seconds (explicitly banned by `eslint-plugin-playwright` in `eslint.config.mjs`).
   - Fix: Remove `waitForTimeout` completely and rely on Playwright's auto-waiting actions and web-first `expect(...)` assertions.
7. **Non-retrying read assertion (`await page.textContent('.submissionstatussubmitted')` + `expect(status).toContain(...)`)**
   - `textContent()` reads a single snapshot immediately and throws if the element has not rendered yet, instead of retrying until timeout. It also breaks if Moodle changes CSS class names.
   - Fix: Use web-first assertions (`await expect(statusRow).toContainText(SUBMISSION_STATUS.submitted)` via `AssignmentPage.expectStatus()`).
8. **Ambiguous generic frame locator (`page.frameLocator('iframe')`)**
   - Moodle pages can contain multiple `<iframe>` elements (rich-text editors, embedded media, or widgets), causing Playwright strict-mode errors or typing into the wrong frame.
   - Fix: Use `components/RichTextEditor.js`, which scopes to `iframe#${fieldId}_ifr` (`#id_onlinetext_editor_ifr`) and waits for `contenteditable="true"`.
9. **TinyMCE hidden `<textarea>` sync race**
   - Calling `.fill('My answer')` directly on TinyMCE's `<body>` without focusing and dispatching key/blur events can submit an empty hidden form field even when text appears visible inside the iframe.
   - Fix: `RichTextEditor.fill()` focuses the body, fills text, and dispatches `Space` / `Backspace` / `Tab` so TinyMCE flushes its value before clicking **Save changes**.
10. **Fragile CSS/XPath/text selectors (`'text=My courses'`, `'.coursename >> nth=0'`, `'//a[contains(@href,"mod/assign")]'`, `'button:has-text("Add submission")'`, `'#id_submitbutton'`)**
    - Positional `nth=0`, raw DOM IDs, and partial text/XPath locators fail when themes update, edit/add button labels change, or multiple links match.
    - Fix: Use accessible role/name locators (`getByRole('button', { name: /Add submission|Edit submission/i })`, `getByRole('button', { name: 'Save changes' })`, `getByRole('row', { name: /Submission status/i })`) and navigate directly by created `cmid`.

### Maintainability & CI Runtime

11. **Repeating full UI login inside every test**
    - Signing in through `/login/index.php` in every test adds seconds of avoidable latency and increases flakiness from login redirects and session cookies.
    - Fix: Authenticate once per role in `tests/setup/auth.setup.js`, save `.auth/<role>.json`, and inject the `asStudent` fixture from `fixtures/ui.js`.
12. **No Page Objects, fixtures, or separation of concerns**
    - Selectors, credentials, navigation, setup, and assertions are inline in one spec file; any Moodle UI upgrade forces duplicated edits across tests.
    - Fix: Encapsulate UI interactions in `pages/AssignmentPage.js` and `components/RichTextEditor.js`, test setup in `fixtures/ui.js`, and test data in `data/shared/builders.js` and `data/shared/factory.js`.

---

## 2. Refactored Test Using This Framework

This matches the pattern implemented in `tests/ui/student/student-journeys.spec.js` (`UI-09`), using `fixtures/ui.js`, `data/shared/builders.js`, `data/shared/factory.js` (`factory`), `data/ui/activity-seeder.js` (`seeder`), stored student `storageState` (`asStudent`), `pages/AssignmentPage.js`, and web-first assertions:

```js
import { expect, test } from '../../../fixtures/ui.js';
import { buildAssignment, SUBMISSION_STATUS } from '../../../data/shared/builders.js';

test('UI-09 student submits online-text assignment and status becomes Submitted for grading @smoke', async ({
  asStudent,
  factory,
  seeder,
  builtInUsers,
}, testInfo) => {
  // 1. Isolated course + enrolment created via Moodle API and tracked for automatic cleanup.
  const course = await factory.course();
  await factory.enrol(builtInUsers.student.id, course.id, 'student');

  // 2. Seed a fresh assignment for this test and resolve its cmid via the API.
  const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

  // 3. Reuse stored student auth state (`asStudent`) and Page Object locators/assertions.
  await asStudent.assignment.goto(assignment.cmid);
  await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);

  await asStudent.assignment.submitOnlineText('Automated student online text submission.');
  await asStudent.assignment.expectStatus(SUBMISSION_STATUS.submitted);
});
```

### Why this solves every failure mode

- **Stored auth state**: `asStudent` loads `.auth/student.json` created by `tests/setup/auth.setup.js`.
- **Factory + Seeder**: Creates unique course + assignment per test and tracks them in `factory.cleanup()` (which runs in `finally`).
- **Page Objects & Components**: `AssignmentPage` + `RichTextEditor` handle TinyMCE readiness, key sync events, and ARIA role locators.
- **Web-first assertions**: `expectStatus()` retries against `getByRole('row', { name: /Submission status/i })` until Playwright's `expect.timeout` (`10s` in `playwright.config.js`).

---

## 3. Finding Root Cause of Flaky Tests in CI

When a test is flaky in CI (configured in `playwright.config.js` with `retries: env.CI ? 2 : 0`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`):

1. **Check Reports First (Playwright HTML & Allure)**
   - Download the merged `playwright-report` and `allure-report` artifacts from the GitHub Actions `report` job (`.github/workflows/ci.yml`).
   - Filter by **Flaky** (failed on attempt 1, passed on retry) and compare **error messages + failure screenshots + stdout** across shards (`shard 1/3..3/3`) to see whether the flake correlates with a specific browser, shard, or wall-clock time (e.g., `:00 UTC` hourly sandbox reset).
2. **Compare Attempt 1 vs Retry Attempt 2 in Trace Viewer**
   - Because `trace: 'on-first-retry'` records a full trace on retry, download `test-results/` and open `trace.zip` via `npx playwright show-trace <path-to-trace.zip>`.
   - Inspect the **Timeline filmstrip** and **Before / Action / After DOM snapshots** on the failing step to spot uninitialized rich-text editors, overlays blocking clicks, or missing form syncs.
3. **Inspect Network, Console & Parallel Clashes**
   - Check the **Network** tab inside Trace Viewer for `5xx` responses, slow endpoints (>45s navigation timeout), or `invalidtoken` responses (hourly reset -> `SandboxResetError`).
   - Verify whether parallel workers touched shared records by checking `RUN_ID` / worker index in titles (`EBQA[<runId>]`) and `video` recordings for unexpected UI state.
