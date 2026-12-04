/**
 * Data tables for data-driven UI tests. Keeping them here (not inline in specs) lets the same
 * cases be reviewed, extended or reused without touching test logic.
 */

/** Moodle deliberately uses one generic message so the form does not reveal which usernames exist. */
export const INVALID_LOGIN = 'Invalid login, please try again';

export type LoginFailureKind =
  'wrong password' | 'unknown user' | 'empty username' | 'empty password';

export interface NegativeLoginCase {
  kind: LoginFailureKind;
  /** Build the attempted credentials from a real, factory-created user. */
  credentials: (user: { username: string; password: string }) => {
    username: string;
    password: string;
  };
  expectedError: string;
}

/**
 * Cases run against a user the test creates, never the shared built-in accounts: repeated failed
 * logins could trigger the account lockout policy for everyone else using the sandbox.
 */
export const NEGATIVE_LOGIN_CASES: NegativeLoginCase[] = [
  {
    kind: 'wrong password',
    credentials: (u) => ({ username: u.username, password: `${u.password}-wrong` }),
    expectedError: INVALID_LOGIN,
  },
  {
    kind: 'unknown user',
    credentials: (u) => ({ username: `${u.username}-nobody`, password: u.password }),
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

export interface RestrictedUrlCase {
  name: string;
  /** `{courseId}` is replaced with a course the student is enrolled in. */
  path: string;
  /** Heading the student must NOT see. */
  forbiddenHeading: RegExp;
}

export const STUDENT_RESTRICTED_URLS: RestrictedUrlCase[] = [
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
