# Debugging challenge (Part F1)

The original test:

```js
test('student submits assignment', async ({ page }) => {
  await page.goto('https://sandbox.moodledemo.net/login/index.php');
  await page.fill('#username', 'student');
  await page.fill('#password', '********'); // real password in the original, masked here
  await page.click('#loginbtn');
  await page.waitForTimeout(5000);
  await page.click('text=My courses');
  await page.click('.coursename >> nth=0');
  await page.click('//a[contains(@href,"mod/assign")]');
  await page.click('button:has-text("Add submission")');
  await page.frameLocator('iframe').locator('body').fill('My answer');
  await page.click('#id_submitbutton');
  const status = await page.textContent('.submissionstatussubmitted');
  expect(status).toContain('Submitted');
});
```

## 1. Problems

| #   | Line                                                                    | Problem                                                                                                                                                                                                       | Category                    |
| --- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | `page.fill('#password', '…')`                                           | Password committed to source control. Anyone with repo access has it, and rotating it means a code change.                                                                                                    | Security                    |
| 2   | `page.goto('https://sandbox.moodledemo.net/…')`                         | Hard-coded environment. Cannot run against a local Docker Moodle or staging without editing the test.                                                                                                         | Maintainability             |
| 3   | `page.waitForTimeout(5000)`                                             | Hard wait. Too long locally (5 s wasted every run), too short on a slow CI runner or a busy sandbox: the main reason it "fails every time in CI".                                                             | Reliability                 |
| 4   | `'.coursename >> nth=0'`                                                | Depends on data that does not exist: the sandbox is reset to an empty site every hour, so there may be no course at all. "Passed last week" = someone had created one.                                        | Test data                   |
| 5   | `'.coursename >> nth=0'`, `//a[contains(@href,"mod/assign")]`           | "First course, first assignment" is whatever happens to be first. The sandbox is shared, so the first course can be someone else's, with no assignment or a different one.                                    | Test data / reliability     |
| 6   | `'button:has-text("Add submission")'`                                   | Not idempotent: after one successful run the button is "Edit submission", so every re-run (or a retry) fails. The test changes the state it depends on.                                                       | Independence                |
| 7   | whole test                                                              | Uses the shared built-in `student` account and leaves its submission behind. Two parallel workers (or two candidates) submitting to the same assignment interfere with each other. Nothing is cleaned up.     | Independence / data         |
| 8   | login steps                                                             | Logs in through the UI in every test instead of reusing a stored session: slow, and repeated logins on a shared account can trigger lockout.                                                                  | Reliability / speed         |
| 9   | `#username`, `#loginbtn`, `#id_submitbutton`, `.coursename`             | CSS ids/classes are implementation details. User-facing locators (`getByLabel('Username')`, `getByRole('button', { name: 'Save changes' })`) survive theme and markup changes.                                | Maintainability             |
| 10  | `'text=My courses'`                                                     | Ambiguous legacy text selector: "My courses" is both a nav link and a page heading; `click` takes the first match, which differs between themes.                                                              | Reliability                 |
| 11  | `page.frameLocator('iframe')`                                           | Any iframe on the page (there can be several: TinyMCE, embedded media, the user tour). And it fills the body before TinyMCE has made it editable.                                                             | Reliability                 |
| 12  | `page.click('#id_submitbutton')` then `page.textContent(...)`           | No synchronisation between submitting and reading: `textContent` runs once, immediately, possibly on the old page.                                                                                            | Reliability                 |
| 13  | `const status = await page.textContent(…); expect(status).toContain(…)` | Non-retrying assertion on a snapshot value. `textContent` returns `null` if the element is not there yet, producing a confusing `TypeError`-like failure instead of a clear "expected Submitted for grading". | Reliability / debuggability |
| 14  | `.submissionstatussubmitted`                                            | The selector encodes the expected result: the class only exists when the status is already "submitted", so the assertion can never show what the status actually was.                                         | Test design                 |
| 15  | `toContain('Submitted')`                                                | Weak oracle. The requirement is the exact status "Submitted for grading".                                                                                                                                     | Test design                 |
| 16  | whole test                                                              | No page objects, no fixtures, no tags, no steps: every UI change means editing every test that logs in or submits.                                                                                            | Maintainability             |
| 17  | whole test                                                              | Does not check the starting state, so a pass does not prove _this_ action changed anything.                                                                                                                   | Test design                 |

Why it "passed last week, fails most of the time, fails every time in CI": it only passes when
someone happened to create a course with an assignment _and_ the student had not submitted yet
_and_ the page loaded within 5 s. In CI the runner is slower, runs in parallel, starts on a
freshly reset or shared site and retries (which re-submits). All conditions fail together.

## 2. Refactored version

This is `UI-09` in [`tests/ui/student/student-journeys.spec.js`](tests/ui/student/student-journeys.spec.js):

```js
test(
  'UI-09 student submits online text and the status becomes Submitted for grading',
  { tag: ['@smoke'] },
  async ({ asStudent, factory, seeder, builtInUsers }, testInfo) => {
    // Own data, created through the API (course, enrolment) and the admin form (assignment).
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    // Stored student session (auth-setup project), page objects, web-first assertions.
    await asStudent.assignment.goto(assignment.cmid);
    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);
    await asStudent.assignment.submitOnlineText(
      'Independent tests can run in any order and in parallel.',
    );

    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.submitted);
  },
);
// The `factory` fixture deletes the course (and with it the assignment and submission) afterwards.
```

What changed, mapped to the problems above:

- Credentials and base URL come from `.env` / CI secrets (`utils/env.js`) → 1, 2.
- No waits; every step waits for a condition: `expect(...).toHaveText` retries, `RichTextEditor.fill`
  waits for TinyMCE's `contenteditable="true"` → 3, 11, 12, 13.
- The test creates its own uniquely named course, enrolment and assignment, opens it by id, and the
  fixture deletes it → 4, 5, 6, 7.
- The student session comes from `storageState` created once in the `auth-setup` project → 8.
- User-facing locators in page objects (`AssignmentPage`, `RichTextEditor`) → 9, 10, 16.
- The status row is read through `getByRole('row', { name: /Submission status/ })` and compared to the
  exact text, before and after → 14, 15, 17.

## 3. Finding the root cause of a flaky test in CI

1. **Reproduce the conditions, not the test.** Run it the way CI does: `CI=1 npx playwright test <file>
--project=firefox --repeat-each=20 --workers=4`. Flakiness that needs parallelism or a slow
   machine only shows up under load. `--retries=0` so failures are not hidden.
2. **Read the trace of a failed attempt** (`trace: 'on-first-retry'`, uploaded as a CI artifact):
   `npx playwright show-trace trace.zip`. Check, in order: the action log (which step and which
   locator), the DOM snapshot _before_ the failing action (was the element there, covered by a
   modal/user tour, or still loading?), the network tab (a slow or failed AJAX call, a 303 to the
   login page = session lost), and the console (JS errors).
3. **Compare with a passing attempt** of the same test in the same run (the retry that passed).
   The first divergence between the two traces is usually the cause.
4. **Use the HTML report across runs**: the "flaky" filter, the retry count per test and which
   browser/shard it fails in. Fails only on one shard → shared-data collision with another test in
   that shard; only in Firefox → timing/rendering; only at hh:58 → sandbox reset.
5. **Classify the cause** - synchronisation (missing wait for a condition), data (shared or
   pre-existing data, collisions, order dependence), environment (reset, rate limit, slow
   service) or a real product race condition. Only the last one is a bug report; the others are
   test fixes.
6. **Fix and prove it**: the same `--repeat-each=20` command passes 20/20, then remove any
   temporary quarantine tag. A test that "passes on retry" is never closed as fixed.
