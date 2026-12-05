# EduBridge QA Automation Framework (JavaScript)

Playwright + JavaScript (ESM) automation framework for the EduBridge Moodle portal, Moodle Web Services REST API, and AI Study Assistant.

## Folder Structure (Part A)

- `api/` — `MoodleClient` (REST client with param flattening + typed errors), `MoodleApi` facade, and Zod `schemas.js`
- `postman/`, `scripts/` — Postman collection/environment and Newman runner (`scripts/run-newman.mjs`)
- `components/` — Reusable UI components (`NavigationDrawer`, `UserMenu`, `ActivityChooser`, `RichTextEditor`, `FormValidation`)
- `pages/` — Page Object Model (`BasePage`, `LoginPage`, `DashboardPage`, `CoursePage`, `AssignmentPage`, `ForumPage`, `GradesPage`, `MyCoursesPage`, `QuizPage`, `App`)
- `fixtures/` — Separate Playwright `test` fixtures per layer: `fixtures/ui.js`, `fixtures/api.js`, and `fixtures/ai.js`
- `data/` — Separated by domain:
  - `data/ui/` — `ui-cases.js`, `activity-seeder.js`, `a11y-baseline.json`
  - `data/api/` — `api-cases.js`
  - `data/ai/` — `golden-dataset.json`, `adversarial.json`, `quiz-answer-key.json`, and `lessons/`
  - `data/shared/` — `builders.js`, `factory.js`, `sweeper.js`
- `utils/` — Shared utilities (`env.js`, `run-id.js`, `sandbox.js`, `provisioner.js`) and UI-only helpers (`utils/ui/a11y.js`)
- `tests/setup/` — `provision.setup.js`, `auth.setup.js`, `cleanup.teardown.js`
- `tests/ui/`, `tests/api/`, `tests/ai/` — Separated test suites
- `ai/` — AI Study Assistant Express service (`ai/assistant/`) and evaluation helpers (`ai/eval/`)

## Setup

```bash
npm ci
npx playwright install chromium firefox webkit
cp .env.example .env   # fill in Moodle passwords
```

## Key Engineering Decisions

1. **Worker-scoped fixture (`builtInUsers`)**: Verified once per worker process instead of per test. It validates the admin token (raising `SandboxResetError` if the hourly sandbox reset wiped it) and caches read-only built-in user IDs (`admin`, `teacher`, `student`).
2. **Test-scoped `factory` & `storageState`**: Every test creates its own uniquely named data (`EBQA[<runId>] ...`) and cleans it up in `finally`. Login tests use `app` (anonymous `page`) instead of stored role sessions.
3. **Typed Moodle REST errors**: Moodle returns HTTP `200` with `{ exception, errorcode, message }` on API errors. `MoodleClient` maps those to `MoodleInvalidTokenError`, `MoodleAccessError`, `MoodleInvalidParameterError`, or `MoodleApiError`, and validates responses with Zod (`MoodleSchemaError`).
4. **Accessibility baseline (`utils/ui/a11y.js`, `data/ui/a11y-baseline.json`)**: `assertPageAccessibility` runs `@axe-core/playwright` (WCAG 2.1 A/AA) on the login, course, and assignment-submission pages, groups all violations by impact (`critical`, `serious`, `moderate`, `minor`), attaches the full report to the Playwright test output, and fails the test **only** on `critical` violations whose rule ID is not in that page's baseline. To accept known critical rules after logging a defect, run `A11Y_UPDATE_BASELINE=1 npm run test:a11y`.
5. **Hourly reset & cleanup (`data/shared/factory.js`, `data/shared/sweeper.js`, `tests/setup/cleanup.teardown.js`)**: Every test cleans up its own courses and users via `factory.cleanup()`, and the `cleanup-verify` teardown sweeps for any remaining `EBQA[<runId>]` records. If the public sandbox resets mid-run at `:00`, Moodle wipes the site and invalidates the provisioned token: `builtInUsers` turns `MoodleInvalidTokenError` into `SandboxResetError` (telling you to re-run provisioning), while `factory.cleanup()` and `sweepRunData()` catch `MoodleInvalidTokenError` / `SandboxResetError` and treat cleanup as already clean because the reset deleted everything created during the run.

## Additional Scripts (Part C)

- `npm run newman` — Run the Postman collection (`postman/edubridge-moodle.postman_collection.json`) with Newman and write an HTML report to `newman/newman-report.html` (requires `npm run provision` first).

## Scripts

- `npm test` — Run all projects
- `npm run test:smoke` — Run `@smoke` tests
- `npm run test:chromium` / `test:firefox` / `test:webkit` — Run UI tests on one browser
- `npm run test:api` — Run API project
- `npm run test:ai` — Run AI project (`AI_MODE=mock` by default)
- `npm run assistant` — Start the AI Study Assistant on `:3005` (`POST /ask`)
- `npm run provision` — Run sandbox provisioning only
- `npm run report` — Open HTML report
- `npm run check` — Run ESLint, Prettier check, and `tsc` check

## AI Study Assistant Testing (Part D)

### Fact-based matching strategy (`ai/eval/matching.js`)

Instead of brittle exact-string matching, each question in `data/ai/golden-dataset.json` defines `expectedFacts` where each fact is a list of acceptable synonym phrases. `evaluateFacts()` normalizes punctuation and casing and passes when every required fact matches at least one phrasing, while `verifyGroundedness()` programmatically verifies that every citation quote appears word for word in `data/ai/lessons/*.md`.

### When to use LLM-as-a-judge (and when not)

- **Use LLM-as-a-judge** for subjective qualities that cannot be expressed as deterministic rules: tone, helpfulness of a refusal, clarity of an explanation for a student, or triaging large samples of production transcripts.
- **Do NOT use LLM-as-a-judge** as the primary gate for facts or safety properties that can be checked deterministically (word-for-word citation existence, canary/secret absence, `refused === true`, schema validity, latency budgets), never use the same model as the judge and system under test, and never rely on an LLM judge alone for prompt-injection checks since the judge itself can be injected.

### Keeping AI tests from becoming flaky in CI

1. **Deterministic `AI_MODE=mock` as the PR gate** (runs with zero API key and zero network variance); run `AI_MODE=live` on a nightly schedule as a quality trend rather than blocking PRs on upstream model jitter.
2. **Temperature `0`** in live mode to minimize output variance.
3. **Fact-based assertions with synonym lists** instead of exact string equality.
4. **Thresholded golden-set pass rate** (`AI_PASS_THRESHOLD=0.9`) rather than brittle all-or-nothing exact checks, paired with a versioned dataset so score changes are traceable.

## CI/CD Pipeline & Parallel Execution (Part E)

Workflow: [`.github/workflows/ci.yml`](.github/workflows/ci.yml)

- **Triggers:** Runs on `pull_request`, `push` to `main`, and nightly at `02:07 UTC` (`cron: '7 2 * * *'`), starting right after the public sandbox's `02:00 UTC` hourly reset so tests finish before `03:00 UTC`.
- **Gate order:** `quality` (`lint`, `format:check`, `typecheck`) -> `provision-newman` (provisions Moodle once, masks the admin token, runs Newman) -> `ui` (3 matrix shards) and `api` -> `report` (merges `blob-report-*` into one Playwright HTML report and generates the Allure HTML report). `ai` runs in parallel with `provision-newman` (`mock` on PR/push, `live` nightly with `secrets.LLM_API_KEY`).
- **Docker image:** Uses `mcr.microsoft.com/playwright:v1.63.0-noble` pinned to `@playwright/test` `1.63.0` in `package.json`.

### Workers vs Shards (and how numbers were chosen)

- **Workers** (`WORKERS=2`) are parallel OS processes on a **single runner machine**, sharing that runner's CPU and memory.
- **Shards** (`--shard=1/3`, `2/3`, `3/3`) split the test list across **separate CI runner machines** in a GitHub Actions matrix.
- **Why `3` shards x `2` workers:** Standard `ubuntu-latest` runners have 2 vCPUs, so `WORKERS=2` keeps Chromium and Firefox responsive without CPU thrashing, while `3` shards divide the UI suite so all shards finish well within the ~60-minute sandbox window without hammering the shared public Moodle site.

### How parallel workers and shards avoid clashing on shared Moodle data

1. **Unique names per shard/worker/test:** Each CI shard sets a distinct `RUN_ID` (`${{ github.run_id }}-${{ github.run_attempt }}-s${{ matrix.shard }}`), and `utils/run-id.js` combines `runId`, `workerIndex`, an incrementing counter, and random hex bytes in every course and user name.
2. **Per-test courses & API setup:** Every UI/API test creates its own isolated course via `factory.course()` and cleans it up in `finally` + `cleanup-verify`.
3. **Read-only built-in accounts + isolated browser contexts:** Built-in `teacher` and `student` accounts are only enrolled in the test's own newly created courses. Tests that log out or test invalid passwords (`UI-02`, `UI-03`) use throw-away factory users or anonymous `app` contexts so shared `storageState` sessions are never invalidated.
4. **Single upfront provisioning:** `provision-newman` provisions `EduBridge QA` once before the `ui` shards and `api` job start, preventing parallel shards from racing to create the same external service.
