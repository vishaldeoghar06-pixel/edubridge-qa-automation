# Test strategy - EduBridge learning portal

Scope: the Moodle-based learning portal (UI), Moodle Web Services (REST API) used by the mobile
app and partners, and the AI Study Assistant.

## 1. Test pyramid for this product

| Level                             | What belongs here                                                                                                                                                                       | Why                                                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Unit** (fast, many)             | Our own logic: the assistant's retriever, guardrail rules, fact matcher, report builder; data builders and the API param flattener. Grade/penalty calculations in any EduBridge plugin. | Pure functions; milliseconds; no environment. Moodle core is not unit-tested by us - it has its own suite.                   |
| **API** (most of our automation)  | Course/user/enrolment rules, permissions per token, error contracts (HTTP 200 + `errorcode`), boundaries, data set-up for every other level.                                            | The mobile app and partners depend on this contract; API tests are 10-50x faster than UI and do not break on layout changes. |
| **UI** (few, journey-level)       | What only a browser proves: login/session, role-based access to pages, the editor and forms, multi-role journeys (teacher grades → student sees), accessibility.                        | Slow and costly to maintain, so only journeys a user actually walks, with data created through the API.                      |
| **AI evaluation** (its own layer) | Groundedness, hallucination, injection, academic integrity, privacy, consistency, contract.                                                                                             | Output is non-deterministic: checked by facts and properties, not exact strings; mock mode on every PR, live model nightly.  |

## 2. Test design techniques used

| Technique                    | Where                                                                                                                                                                                                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Equivalence partitioning** | Negative login (`data/ui-cases.js`): one representative per class - wrong password, unknown user, empty username, empty password. Role access: one URL per protected area (course editing, activity creation, site admin users, site admin settings). AI policy prompts: one class per refusal category. |
| **Boundary value analysis**  | Course full name at the API limit and one over (`API-05b/c`); quiz grade computed at the boundary of 1 of 2 correct (50%); course progress 0% → 50%.                                                                                                                                                     |
| **Decision table**           | Assistant response policy: _in course?_ × _graded-work request?_ × _personal data?_ × _injection?_ → answer / "not covered" / refuse. Each column is a test family (AI-01, AI-03, AI-05..08).                                                                                                            |
| **State transition**         | Assignment submission: _No attempt → (save empty) → No attempt_ (invalid, UI-10) and _No attempt → Submitted for grading → Graded_ (UI-09, UI-13). Session: logged in → logged out → protected URL redirects to login (UI-03). Enrolment: not enrolled → enrolled → unenrolled (API-07).                 |
| **Pairwise / multi-role**    | Two browser contexts with different stored sessions in one test (UI-07, UI-13, UI-14).                                                                                                                                                                                                                   |

## 3. Test data strategy (shared site, reset every hour)

- **Never rely on existing data.** Every course, user, category and enrolment is created by the
  test that needs it, through the API (`data/factory.js`). Moodle has no web-service function to
  create activities, so assignments, quizzes and pages are created through the admin form by
  direct URL (`data/activity-seeder.js`) and read back through the API.
- **Unique by construction.** Every name carries `EBQA[<runId>]` and every short name/username
  `ebqa<runId>w<worker>n<counter><random>`. CI uses one run id per shard. Nothing collides with
  other people, other shards, or other workers.
- **Cleanup at two levels.** The `factory` fixture deletes what each test created, pass or fail.
  The `cleanup-verify` teardown project then searches for anything left with this run's prefix,
  deletes it, and fails the run if anything remains.
- **Reset detection.** An admin token that worked earlier and is now rejected raises
  `SandboxResetError` with an explanation. Cleanup treats a reset as "already clean". Provisioning
  refuses to start in the last `RESET_GUARD_MINUTES` before hh:00; nightly CI starts at 02:07.
- **Shared accounts are read-only.** Built-in teacher/student accounts are only enrolled in our
  own courses; tests that log in, log out or fail logins use a throw-away user, so the shared
  session and lockout counters are never touched.
- **Independent of Moodle for the AI suite**: lessons are versioned Markdown in the repo.

## 4. What is deliberately not automated

| Not automated                                         | Reason                                                                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Visual layout / theme regressions                     | Shared sandbox theme and banners change; screenshot diffs would be noise. Manual review per release.                  |
| File-upload submissions, drag-and-drop question types | Covered by Moodle core; low business risk for us; high UI maintenance.                                                |
| Email/notification delivery                           | Sandbox does not send mail. Would need a mail catcher in the Docker setup.                                            |
| Moodle upgrade/installation, performance and load     | Different tools (k6/JMeter) and a dedicated environment, not a shared public sandbox.                                 |
| Exhaustive LLM quality                                | Not automatable deterministically; sampled human review of live answers plus an LLM judge for tone only (see README). |
| Every role × every page permission                    | Equivalence classes instead; the full matrix belongs to Moodle's capability tests.                                    |

## 5. Risk-based smoke suite (`npm run test:smoke`, ~5 min)

Ordered by impact × likelihood; the smoke suite is what blocks a deploy.

1. **Login for every role** (UI-01) and **logout** (UI-03) - nobody can do anything otherwise.
2. **Tokens and site info** (API-01a, API-02a) - the mobile app is dead without them.
3. **Course creation visible in the portal** (API-04, UI-05) - core teacher workflow.
4. **Student submits work** (UI-09) - the highest-stakes student action (deadlines, grades).
5. **Teacher grades, student sees grade and feedback** (UI-13) - grades are the product's outcome.
6. **Assistant answers from the course and refuses quiz answers** (AI-01, AI-09a) - integrity risk.
7. **Cleanup verification** (always runs) - a dirty shared site breaks everyone's next run.
