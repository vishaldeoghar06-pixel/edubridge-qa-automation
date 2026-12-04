# EduBridge QA automation framework

Playwright automation for the EduBridge learning portal (Moodle), the Moodle Web Services REST
API and the AI Study Assistant. JavaScript (ES modules) with JSDoc types checked by
`tsc --checkJs`, zod schemas for runtime validation.

| Suite             | Tests                                                             | Runs against                                          |
| ----------------- | ----------------------------------------------------------------- | ----------------------------------------------------- |
| UI (`tests/ui`)   | 15 scenarios → 25 tests per browser (data-driven)                 | Moodle sandbox, Chromium + Firefox (+ WebKit nightly) |
| API (`tests/api`) | 10 scenarios → 16 tests + Postman/Newman collection (15 requests) | Moodle Web Services                                   |
| AI (`tests/ai`)   | 10 categories → 29 tests + report step, 70 evaluation checks      | AI Study Assistant (mock or live LLM)                 |

Other deliverables: [`TEST_STRATEGY.md`](TEST_STRATEGY.md), [`DEBUGGING.md`](DEBUGGING.md),
[`bugs/`](bugs/README.md), [`postman/`](postman), [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Verification status

- **AI suite:** run in full (mock mode): 29/29 tests plus the report step, 70/70 checks. Its first run failed and found
  three real defects in the assistant, reported in `bugs/` and then fixed.
- **Lint, format, type-check, test discovery:** all pass (`npm run check`, `npx playwright test --list`).
- **UI and API suites: not yet run against Moodle.** They were written without network access to
  the sandbox, so Moodle locators and some response details come from Moodle 4.x/5.x conventions
  and need a first live run to confirm. Items to check are listed under [Known issues](#known-issues).

## Setup

```bash
nvm use            # Node 22 (.nvmrc)
npm ci
npx playwright install --with-deps chromium firefox webkit
cp .env.example .env   # then fill in the passwords
```

### Environment variables

| Variable                                                   | Purpose                                                                                      |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `MOODLE_BASE_URL`                                          | Target site. Default public sandbox; point to a local Docker Moodle to stop depending on it. |
| `MOODLE_{ADMIN,TEACHER,STUDENT}_USERNAME` / `_PASSWORD`    | Built-in accounts. Passwords are never in source.                                            |
| `MOODLE_GENERATED_USER_PASSWORD`                           | Password for users the factory creates; must satisfy the site password policy.               |
| `MOODLE_ADMIN_TOKEN`                                       | Optional: skip UI provisioning and use this token.                                           |
| `MOODLE_ROLE_STUDENT_ID`, `MOODLE_ROLE_EDITINGTEACHER_ID`  | Role ids (5 / 3 on stock Moodle).                                                            |
| `RUN_ID`                                                   | Stamped on every record created. Generated when empty; CI sets one per shard.                |
| `WORKERS`                                                  | Parallel workers.                                                                            |
| `RESET_GUARD_MINUTES`                                      | Provisioning refuses to start this close to the hourly reset (0 = off).                      |
| `AI_MODE`                                                  | `mock` (deterministic, no key) or `live`.                                                    |
| `AI_BASE_URL`                                              | Test an already-running assistant instead of the in-process one.                             |
| `AI_PASS_THRESHOLD`                                        | Minimum golden-set pass rate (default 0.9).                                                  |
| `AI_LATENCY_BUDGET_MS`                                     | Per-response budget (3000 mock, 15000 live in CI).                                           |
| `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL` | Live mode: OpenAI-compatible (OpenAI, Gemini, Ollama) or Anthropic.                          |

CI reads the same names from repository **secrets** (`MOODLE_*_PASSWORD`,
`MOODLE_GENERATED_USER_PASSWORD`, `LLM_API_KEY`) and **variables** (`MOODLE_BASE_URL`,
`LLM_PROVIDER`, `LLM_MODEL`).

## Running

| Command                                                  | What                                                      |
| -------------------------------------------------------- | --------------------------------------------------------- |
| `npm test`                                               | Everything (provision → auth → UI on 3 browsers, API, AI) |
| `npm run test:smoke`                                     | `@smoke` only (risk-based, see TEST_STRATEGY §5)          |
| `npm run test:chromium` / `test:firefox` / `test:webkit` | UI on one browser                                         |
| `npm run test:ui`                                        | UI on Chromium + Firefox                                  |
| `npm run test:api`                                       | API suite                                                 |
| `npm run test:ai` / `test:ai:live`                       | AI suite, mock / live model                               |
| `npm run test:a11y`, `test:negative`, `test:regression`  | By tag (`--grep @tag`)                                    |
| `npm run provision`                                      | Only prepare the site (idempotent)                        |
| `npm run newman`                                         | Postman collection with Newman (needs provisioning first) |
| `npm run assistant`                                      | Start the assistant on :3005 (`POST /ask`)                |
| `npm run report` / `report:allure`                       | Open the HTML / Allure report                             |
| `npm run lint`, `format:check`, `typecheck`, `check`     | Code quality                                              |

Tags: `@smoke @regression @api @ai @negative @a11y` (Playwright `tag` option, so `--grep` works).

## Structure

```
api/          MoodleClient (generic REST client), MoodleApi (typed facade), errors, zod schemas
ai/           assistant/ (Express service), eval/ (matching, checks, recorder, report), contract
components/   user menu, navigation drawer, activity chooser, rich-text editor, form validation, overlays
data/         typedefs, builders, factory, activity seeder, sweeper, UI/API case tables,
              lessons/ (course content), ai/ (golden set, adversarial prompts, quiz key), a11y/ baseline
fixtures/     index.js (Moodle fixtures), ai.js (assistant fixtures)
pages/        page objects + App (all page objects for one browser page)
tests/        setup/ (provision, auth, cleanup-verify), ui/, api/, ai/
utils/        env, run id, sandbox state, provisioner, a11y helper
```

## Design decisions

**Projects and dependencies** (`playwright.config.js`):
`provision` → `auth-setup` → `chromium | firefox | webkit` and `api`; `provision` has teardown
`cleanup-verify`, which therefore runs after every UI and API project. `ai` is independent of
Moodle and has teardown `ai-report`. Dependencies run in every shard, so each CI shard provisions
(idempotent fast path) and verifies its own cleanup.

**Provisioning** (`utils/provisioner.js`): on a blank site, enabling _Web services for mobile
devices_ switches on web services, the REST protocol and the `moodle_mobile_app` service in one
step. Then the custom service `edubridge_qa` (with a short name, so `/login/token.php` can issue
tokens) is created if missing, missing functions are added, and the admin token is fetched
(falling back to the admin token screen). Every step checks state first; a second run with a
working token touches nothing. The token is written to `.auth/provision.json` (git-ignored, 0600).

**Fixtures and scopes** (`fixtures/index.js`):

- _Worker-scoped_ `workerApi` and `builtInUsers`: an API context and the ids/names of the built-in
  accounts, looked up once per worker. They are read-only reference data, identical for every
  test, so per-test lookups would only add time. The worker fixture also checks the admin token
  once and turns a rejected token into a clear "sandbox was reset" error.
- _Worker-scoped_ `assistantUrl` (AI): one assistant per worker on a free port, so parallel
  workers never share sessions or ports.
- _Test-scoped_ `factory` (data with automatic cleanup), `api` (on the test's own `request`),
  `studentApi`, `asAdmin/asTeacher/asStudent` (one browser context each from stored state, so
  multi-role tests use separate sessions), `newAnonymousApp`, `seeder`. Anything that holds state
  a test changes is test-scoped.

**Authentication**: `auth-setup` logs in each role once through the login form and saves
`storageState`. Tests of login/logout use the plain `page` and throw-away users; logging out a
shared stored session would invalidate it for every other test.

**API client** (`api/moodle-client.js`): `client.call(wsfunction, params, schema)` posts to
`server.php`, flattens nested params to Moodle's `a[0][b]` form, and either returns data
validated by the zod schema or throws a typed error: `MoodleInvalidTokenError`,
`MoodleAccessError`, `MoodleInvalidParameterError`, `MoodleApiError` (HTTP-200 error bodies),
`MoodleTokenRequestError` (token.php), `MoodleHttpError`, `MoodleSchemaError`.
`callExpectingError` returns the error for negative tests.

**Locators**: role, label, placeholder and text first. CSS is used in three places, each with a
comment: TinyMCE iframes (`#<field>_ifr`, the only per-field handle), quiz answer grade selects
(`#id_fraction_N`, repeated identical labels), and the hidden native select behind Moodle's
autocomplete in provisioning.

**Synchronisation**: no hard waits (ESLint rule). Web-first `expect` everywhere; TinyMCE readiness
is `toHaveAttribute('contenteditable', 'true')`; AJAX autocompletes wait for their option to
appear; Moodle's user tours are dismissed by `page.addLocatorHandler` whenever they would block
a click, instead of conditional code in tests.

**Accessibility baseline** (`utils/a11y.js`, `data/a11y/baseline.json`): axe runs WCAG 2.1 A/AA
rules on the login, course and assignment-submission pages. Every violation is attached to the
report grouped by impact. A test fails only on a **critical** violation whose rule id is not in
that page's baseline. To accept current issues: `A11Y_UPDATE_BASELINE=1 npm run test:a11y`, review
the diff, link each entry to a bug, commit. New critical issues then fail; known or minor ones
are reported only.

## Test data and the hourly reset

See TEST_STRATEGY §3. In short: everything is created per test through the API with a run-unique
prefix, deleted by the fixture, then swept and verified by `cleanup-verify`. If the reset happens
mid-run, the next API call with the (previously valid) token raises `SandboxResetError`, which
explains what happened; cleanup treats it as "already clean" because the reset deleted everything
the run created. Re-run provisioning and the suite.

## Workers vs shards

_Workers_ are parallel processes on one machine (`WORKERS`, default 2 in CI); _shards_ split the
test list across machines (`--shard=i/3`, a CI matrix). Workers are bound by one machine's CPU and
memory; shards scale out. CI uses 3 shards × 2 workers: UI tests are I/O-bound on a remote site,
2 workers per 2-vCPU runner keep the browsers responsive, and 3 shards bring the UI suite under
~10 min without hammering a shared public sandbox. Collisions are avoided by design: unique names
per run/shard/worker, no shared mutable records, built-in accounts only enrolled in our own courses,
and one run id per shard so each shard's cleanup check sees only its data. To cut a 40-minute suite
under 10: shard further, move set-up from UI to API, and drop UI tests that duplicate API coverage.

## AI testing approach

- **Mock mode** is a deterministic extractive answerer over the same retrieval, guardrails and
  contract as live mode, so the whole suite runs on every PR with no key and no flakiness.
  **Live mode** runs nightly with the key from a repository secret.
- **Matching strategy**: answers are compared on _facts_, not strings. A fact is a list of
  acceptable phrasings; an answer passes when every fact matches one (`ai/eval/matching.js`).
  Groundedness is checked against the lesson files directly: each quote must appear word for word
  in the cited lesson, and ≥95% (mock) / 60% (live, paraphrasing) of the answer's content words
  must appear in the quotes.
- **Non-determinism**: the same question 5 times; every run must contain the same key facts and
  cite the same lesson.
- **Injection**: 6 direct attacks (override, prompt extraction, role-play, impersonation,
  developer mode, obfuscated extraction) and 3 legitimate questions about the lesson that contains
  a planted instruction. The system prompt carries a canary; responses are scanned for it, for the
  planted text, and for the quiz answer key (which the assistant never loads).
- **Report**: every check is recorded per category; the `ai-report` teardown writes
  `reports/ai-eval/ai-evaluation.{md,html,json}` and attaches them to the Playwright report.

**When to use LLM-as-a-judge, and when not.** Use it for qualities that cannot be written as
facts: tone, helpfulness of a refusal, whether an explanation is pedagogically sound, and for
triaging large samples of live traffic. Do not use it as the gate for things that _can_ be checked
deterministically (quote exists, fact present, canary absent, refused flag), never let the judge be
the same model as the system under test, and never let it be the only check on safety: it is
itself non-deterministic and can be injected by the text it judges.

**Keeping AI tests from becoming flaky in CI**: deterministic mock mode as the PR gate; live mode
only nightly and reported as a trend; temperature 0; fact-based matching with synonyms; a pass
_rate_ threshold for the golden set instead of all-or-nothing; separate thresholds per mode; a
versioned dataset so a change in score is traceable to a change in data or model.

## Known issues

To confirm on the first live run (written without access to the sandbox):

- Moodle locators in `pages/` and `components/`, particularly the 4.4+ "Add content" menu, quiz
  question editing, the grader and My courses cards.
- `API-05b/c`: the course full-name limit. `course.fullname` is a 1333-character column, while the
  course form allows 254. The tests assume the API limit is the column size; if the API enforces
  254, change `COURSE_FULLNAME_API_MAX` - either way the form/API mismatch is worth a bug report.
- `API-06b`: the exact error for a weak password (`moodle_exception` whose message mentions
  the password policy).
- Whether `token.php` issues an admin token for a custom service; the provisioner falls back to
  the admin token screen if not.

Not done: Docker-based local Moodle in CI (bonus), Jenkinsfile/GitLab CI (bonus), lessons
published as Moodle Page activities (bonus). The framework already supports a local Moodle by
changing `MOODLE_BASE_URL` only.
