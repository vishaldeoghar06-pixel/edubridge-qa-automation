# BUG-001: Moodle 5.3 User Menu Toggle Violates WCAG 2.1 `label-content-name-mismatch` (and Front-Page Links Fail 3:1 Contrast)

- **Issue Key:** `BUG-001`
- **Issue Type:** Bug (Accessibility / WCAG 2.1 Level A)
- **Title:** User menu button (`#user-menu-toggle`) fails `label-content-name-mismatch` across authenticated pages, and front-page inline links fail `link-in-text-block` contrast (`1.11:1`)
- **Environment & Version:**
  - Target URL: `https://sandbox.moodledemo.net` (Moodle `5.3`, Boost theme)
  - Browser & Runner: Chromium via `@playwright/test` `1.63.0` + `@axe-core/playwright` `4.14.1` (WCAG 2.1 A/AA tags: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`)
  - OS: Windows 11 (`node v24.18.0`)
- **Severity:** Major (`axe-core` impact: `serious`)
- **Priority:** P2 – High

---

## Preconditions

1. Authenticated session as any enrolled user (`student`, `teacher`, or `admin`) on `https://sandbox.moodledemo.net`.
2. `@axe-core/playwright` scan configured with WCAG 2.1 A/AA tags (implemented in `tests/ui/a11y/accessibility.spec.js` and `utils/ui/a11y.js`).

---

## Steps to Reproduce

1. Log in as `student` (or run `npm run test:a11y`).
2. Navigate to any course page (`/course/view.php?id=<id>`), assignment submission page (`/mod/assign/view.php?id=<cmid>&action=editsubmission`), or site home (`/?redirect=0`).
3. Run `new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()`.
4. Inspect the `results.violations` array (`serious` impact bucket).

---

## Expected Result

- Zero `serious` or `critical` WCAG 2.1 A/AA violations:
  - Buttons with visible text (e.g., user initials inside `#user-menu-toggle`) must include that visible text in their accessible name (WCAG 2.5.3 Label in Name), or mark purely decorative initials with `aria-hidden="true"`.
  - Inline links inside body text must either be underlined or maintain at least `3:1` contrast ratio against surrounding prose (`#6a737b`).

---

## Actual Result

1. **Across Course & Assignment pages (`UI-15b`, `UI-15c`) and Site Home (`/?redirect=0`):**
   - Rule: `label-content-name-mismatch` (`serious`)
   - Selector: `#user-menu-toggle`
   - HTML:
     ```html
     <a
       href="#"
       role="button"
       id="user-menu-toggle"
       data-bs-toggle="dropdown"
       aria-label="User menu"
       aria-haspopup="true"
       aria-controls="user-action-menu"
       class="btn dropdown-toggle"
     ></a>
     ```
   - Failure summary: _"Text inside the element is not included in the accessible name"_ (the visible user initials inside the avatar span are overridden by `aria-label="User menu"`).
2. **On Site Home (`https://sandbox.moodledemo.net/?redirect=0`):**
   - Rule: `link-in-text-block` (`serious`) on `a[href$="download.moodle.org/"]`, `a[href="login/index.php"]`, and `a[href$="school.moodledemo.net/"]`
   - Contrast: `1.11:1` (`#0f6cbf` link text against `#6a737b` surrounding text, below the `3:1` minimum, with no `text-decoration: underline`).

---

## Evidence

- Screenshot of `https://sandbox.moodledemo.net/?redirect=0` with `#user-menu-toggle` and low-contrast prose links:
  - [bug-001-a11y-moodle-page.png](evidence/bug-001-a11y-moodle-page.png)
- Playwright Trace recording of the session & DOM snapshots (`npx playwright show-trace bugs/evidence/bug-001-moodle-a11y-trace.zip`):
  - [bug-001-moodle-a11y-trace.zip](evidence/bug-001-moodle-a11y-trace.zip)
- Also reproduced in `npm run test:a11y` attachments (`a11y-course.json` & `a11y-assignmentSubmission.json`, `nodesCount: 1` for `label-content-name-mismatch`).

---

## Developer Fix Notes

1. In Moodle's Boost user menu template (`lib/templates/user_menu.mustache`), add `aria-hidden="true"` to the visual `.userinitials` badge span inside `#user-menu-toggle` so screen readers and voice-control tools match `aria-label="User menu"` without a visible text mismatch.
2. Add `text-decoration: underline` (or increase link/body contrast to >= `3:1`) for inline prose links in site announcement/front-page blocks.
