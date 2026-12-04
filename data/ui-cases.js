/**
 * Data tables for data-driven UI tests. Keeping them here (not inline in specs) lets the same
 * cases be reviewed, extended or reused without touching test logic.
 */

/** Moodle deliberately uses one generic message so the form does not reveal which usernames exist. */
export const INVALID_LOGIN = 'Invalid login, please try again';

/**
 * Cases run against a user the test creates, never the shared built-in accounts: repeated failed
 * logins could trigger the account lockout policy for everyone else using the sandbox.
 */
export const NEGATIVE_LOGIN_CASES = [
  {
    kind: 'wrong password',
    credentials: (u) => ({
      username: u.username,
      password: `${u.password}-wrong`,
    }),
    expectedError: INVALID_LOGIN,
  },
  {
    kind: 'unknown user',
    credentials: (u) => ({
      username: `${u.username}-nobody`,
      password: u.password,
    }),
    expectedError: INVALID_LOGIN,
  },
  {
    kind: 'empty username',
    credentials: (u) => ({ username: '', password: u.password }),
    expectedError: INVALID_LOGIN,
  },
  {
    kind: 'empty password',
    credentials: (u) => ({ username: u.username, password: '' }),
    expectedError: INVALID_LOGIN,
  },
];
export const STUDENT_RESTRICTED_URLS = [
  {
    name: 'course settings',
    path: '/course/edit.php?id={courseId}',
    forbiddenHeading: /Edit course settings/,
  },
  {
    name: 'add an activity',
    path: '/course/modedit.php?add=assign&type=&course={courseId}&section=0&return=0',
    forbiddenHeading: /Adding a new Assignment/,
  },
  {
    name: 'site administration: users',
    path: '/admin/user.php',
    forbiddenHeading: /^Browse list of users$/,
  },
  {
    name: 'site administration: settings',
    path: '/admin/settings.php?section=optionalsubsystems',
    forbiddenHeading: /Advanced features/,
  },
];
