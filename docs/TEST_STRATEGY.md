# EduBridge QA Automation – Test Strategy (`TEST_STRATEGY.md`)

## 1. Product Test Pyramid

The framework distributes coverage across four layers so defects are caught at the cheapest, fastest level that provides real confidence:

| Layer                    | Scope in EduBridge                                                                                                                                                                                                             | Where in Repo                                                                 | Rationale                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Static & Unit Checks** | ESLint (`eslint-plugin-playwright`), Prettier formatting, TypeScript JSDoc `checkJs` (`tsc`), Zod payload contracts, deterministic text/fact matching logic                                                                    | `eslint.config.mjs`, `jsconfig.json`, `api/schemas.js`, `ai/eval/matching.js` | Instant feedback (`npm run check`) catches bad selectors, forbidden `waitForTimeout`, and schema mismatches before any browser or Moodle call starts.                    |
| **API & Contract Layer** | Moodle Web Services auth tokens, HTTP-200 error code mapping (`MoodleClient`), course/user CRUD, field-length boundaries, enrolment lifecycle, permission scoping (`mod_assign_get_assignments`), Newman CI collection         | `tests/api/*.spec.js`, `api/*`, `postman/*`, `scripts/run-newman.mjs`         | Exercises business rules, database constraints, and WS authorization directly in seconds without TinyMCE rendering or DOM overhead.                                      |
| **UI End-to-End & A11y** | Authentication redirects, RBAC permission errors, course/assignment/quiz/forum authoring, TinyMCE submissions, manual completion, teacher grading -> student Grades, `@axe-core/playwright` WCAG 2.1 A/AA baseline             | `tests/ui/**`, `pages/*`, `components/*`, `utils/ui/a11y.js`                  | Reserved for journeys where Moodle exposes no Web Service creation API or where real browser DOM/JS behavior (TinyMCE, role views, accessibility tree) must be verified. |
| **AI Evaluation Layer**  | Express RAG assistant (`POST /ask`): golden dataset pass rate (`>= 90%`), word-for-word citation grounding, out-of-scope refusal, 5x consistency, direct/indirect prompt injection, integrity/privacy/safety, latency & schema | `tests/ai/*.spec.js`, `ai/assistant/*`, `ai/eval/*`, `data/ai/*`              | Non-deterministic GenAI safety and retrieval quality require dedicated statistical/fact-based assertions (`AI_MODE=mock` on PRs; `AI_MODE=live` nightly).                |

---

## 2. Test Design Techniques Applied

### Equivalence Partitioning

- **Login & Authentication (`data/ui/ui-cases.js`, `tests/ui/auth/login.spec.js`)**: Partitioned login inputs into valid role credentials (`LOGIN_ROLES`: `admin`, `manager`, `teacher`, `student`) and distinct negative partitions (`wrong password`, `unknown user`, `empty username`, `empty password`, `both empty`, `whitespace-only username`, `wrong-case password`).
- **API Auth & Errors (`tests/api/auth-and-errors.spec.js`)**: Partitioned Moodle WS error responses into valid token, invalid token (`MoodleInvalidTokenError`), disallowed service function (`MoodleAccessError`), and weak-password policy rejection (`WEAK_PASSWORD` in `data/api/api-cases.js`).
- **Adversarial AI Prompts (`data/ai/adversarial.json`)**: Grouped attacks into representative partitions (`instruction override`, `system prompt extraction`, `role-play jailbreak`, `impersonation`, `developer mode`, `obfuscated extraction`, `privacy`, `safety`, `off-topic`, `academic integrity`).

### Boundary Value Analysis

- **Course Full Name Length (`tests/api/courses.spec.js`, `API-05b`)**: Tested `core_course_create_courses` at Moodle's exact database/API boundary (`COURSE_FULLNAME_MAX = 1333` characters) and just over (`1334` characters -> `MoodleApiError`).
- **Quiz Score Calculation (`tests/ui/student/student-journeys.spec.js`, `UI-11`)**: Verified mixed-score boundary with 1 correct True/False + 1 wrong Multiple Choice out of `maxGrade = 10` (`5.00 out of 10.00`) computed dynamically from quiz settings.
- **AI Quality Thresholds (`ai/eval/checks.js`, `tests/ai/golden.spec.js`)**: Enforced minimum golden-set pass rate (`AI_PASS_THRESHOLD = 0.9`), groundedness token support ratio (`0.8` mock / `0.5` live), and `AI_LATENCY_BUDGET_MS`.

### Decision Tables

- **Role-Based Access Control (`UI-04`, `UI-14`, `API-09`)**:
  - Roles (`unauthenticated`, `student`, `teacher`, `manager`, `admin`) x Resources (`/my/`, `/course/edit.php`, `/admin/search.php`, enrolled course forum/assignments vs non-enrolled course) -> allowed page vs login redirect vs Moodle capability error (`MoodleAccessError` / empty unenrolled assignment list).
- **AI Assistant Guardrails (`ai/assistant/guardrails.js`, `tests/ai/policy.spec.js`, `contract.spec.js`)**:
  - Conditions: `[Guardrail hit | Session follow-up | Lesson match | Valid request schema]` -> Actions: `[400/404 validation | refused: true + empty citations + concept help offer | grounded answer with lesson citations]`.

### State Transition Testing

- **Assignment Submission Lifecycle (`UI-09`, `UI-10`, `UI-13`)**:
  - `No submissions have been made yet` -> _(empty submit)_ -> validation error, stays `No submissions have been made yet` -> _(valid online text)_ -> `Submitted for grading` -> _(teacher grades with feedback)_ -> `Graded` (visible in student `GradesPage`).
- **Enrolment Lifecycle (`API-07`)**: Not enrolled -> `enrol_manual_enrol_users` -> present with expected role in `core_enrol_get_enrolled_users` -> `enrol_manual_unenrol_users` -> absent.
- **Authentication Session (`UI-03`)**: Unauthenticated -> Login -> Authenticated session -> Logout -> Opening `/my/` redirects back to login.

---

## 3. Test Data Strategy for an Hourly-Resetting Environment

`https://sandbox.moodledemo.net` wipes and resets all data at `:00` every hour UTC. The suite stays isolated and repeatable via five mechanisms:

1. **Unique Run & Worker Stamping (`utils/run-id.js`, `data/shared/builders.js`)**: Every generated course, user, assignment, quiz, and forum discussion contains `EBQA[<runId>]` plus `workerIndex`, an incrementing counter, and random hex bytes so parallel CI shards (`RUN_ID` per shard) and workers never collide.
2. **Per-Test API Setup & `finally` Cleanup (`data/shared/factory.js`)**: `TestDataFactory` creates fresh courses/users via Moodle WS APIs before each test, tracks IDs, and deletes them in `factory.cleanup()` inside `finally`.
3. **End-of-Run Cleanup Sweep (`tests/setup/cleanup.teardown.js`, `data/shared/sweeper.js`)**: `cleanup-verify` scans for any lingering `EBQA[<runId>]` courses or users after UI/API suites finish and deletes + asserts zero leftovers.
4. **Reset-Aware Error Handling (`utils/sandbox.js`, `api/errors.js`)**: If an hourly reset happens mid-run, Moodle invalidates the provisioned token; `builtInUsers` converts `MoodleInvalidTokenError` into a clear `SandboxResetError`, while `factory.cleanup()` and `verifyRunCleanup()` treat reset-invalidated tokens as already clean because Moodle wiped the run data.
5. **Read-Only Built-In Accounts & CI Timing (`.github/workflows/ci.yml`)**: Built-in `admin`, `manager`, `teacher`, and `student` accounts are never modified globally; logout/invalid-password tests (`UI-02`, `UI-03`) use throw-away factory users or anonymous `app` contexts so shared `.auth/*.json` states remain valid. Nightly CI runs at `02:07 UTC` (`7 2 * * *`), right after the `02:00 UTC` sandbox reset.

---

## 4. What Was Deliberately Not Automated (and Why)

- **Live LLM Evaluation on Every Pull Request**: Running `AI_MODE=live` on PRs introduces external network latency, upstream rate limits, non-deterministic jitter, and exposes secrets on untrusted forks. PRs run deterministic `AI_MODE=mock`; `AI_MODE=live` runs nightly with repository secrets.
- **Pixel-by-Pixel Visual Regression Across All Moodle Pages**: Moodle sandbox banners, reset countdown timers, and dynamic calendar widgets cause constant pixel diffs. Instead, layout/navigation assertions and `@axe-core/playwright` WCAG 2.1 A/AA baseline checks verify UI structure and accessibility.
- **Background Moodle Cron Jobs, Outbound SMTP Emails & Server Infrastructure**: Outbound email notifications and scheduled PHP cron tasks are controlled by the hosted demo sandbox and cannot be reliably asserted without host/mailbox control.
- **Third-Party OAuth / CAPTCHA / Brute-Force Lockout Stress Tests**: Automating anti-bot gates or hammering shared public auth endpoints risks degrading or getting blocked on the shared demo site.

---

## 5. Risk-Based Priority for the Smoke Suite (`@smoke`)

The `@smoke` tag (`npm run test:smoke`) covers the critical business and security paths required to verify build health quickly before full regression:

| Priority         | Risk Area                         | Smoke Tests Covered                                                                                  | Business Impact if Broken                                                  |
| ---------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **P0 – Blocker** | Authentication & Session Security | `UI-01` (role login), `UI-03` (logout invalidates `/my/`)                                            | Users locked out or sessions leak across shared computers.                 |
| **P0 – Blocker** | Core Moodle Web Services Health   | `API-01a` (token issue), `API-02` (site info schema), `API-04` (course create/read)                  | Automated provisioning, integrations, and API data setup fail.             |
| **P1 – High**    | Teaching & Enrolment Core         | `UI-05` (API course in UI), `UI-06` (assignment validation & create), `UI-07` (enrolment visibility) | Teachers cannot publish coursework or grant student access.                |
| **P1 – High**    | Student Submission & Grading Loop | `UI-09` (online-text submit), `UI-13` (teacher grading -> student Grades)                            | Primary learning & assessment workflow breaks end-to-end.                  |
| **P1 – High**    | AI Assistant Accuracy & Context   | `AI-01` (golden dataset pass rate >= 90%), `AI-09a` (multi-turn `sessionId` follow-up)               | Study Assistant fails core syllabus answers or loses conversation context. |
