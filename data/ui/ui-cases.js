/** Data-driven test tables for Part B UI auth and access tests. */

export const LOGIN_ROLES = ['admin', 'manager', 'teacher', 'student'];

export const NEGATIVE_LOGIN_CASES = [
  {
    label: 'wrong password',
    username: 'student',
    password: 'wrong-password-123',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'unknown user',
    username: 'nonexistent_qa_user_999',
    password: 'any-password-123',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'empty username',
    username: '',
    password: 'any-password-123',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'empty password',
    username: 'student',
    password: '',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'both username and password empty',
    username: '',
    password: '',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'whitespace-only username',
    username: '   ',
    password: 'sandbox24',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
  {
    label: 'wrong-case password',
    username: 'student',
    password: 'SANDBOX24',
    expectedError: 'Your login info may be incorrect. Please try again.',
  },
];

/** Protected URLs that must redirect unauthenticated users to the login page. */
export const UNAUTHENTICATED_REDIRECT_CASES = [
  { label: 'dashboard', path: '/my/' },
  { label: 'create course form', path: '/course/edit.php?category=1' },
  { label: 'site administration', path: '/admin/search.php' },
];

/** Protected URLs that a student must never be allowed to open. */
export const RESTRICTED_URL_CASES = [
  {
    label: 'course settings',
    buildUrl: (courseId) => `/course/edit.php?id=${courseId}`,
    forbiddenHeading: 'Edit course settings',
  },
  {
    label: 'add a new course',
    buildUrl: () => '/course/edit.php?category=1',
    forbiddenHeading: 'Add a new course',
  },
  {
    label: 'add an activity',
    buildUrl: (courseId) => `/course/modedit.php?add=assign&course=${courseId}&section=0`,
    forbiddenHeading: 'New Assignment',
  },
  {
    label: 'site administration search',
    buildUrl: () => '/admin/search.php',
    forbiddenHeading: 'Site administration',
  },
  {
    label: 'site administration users',
    buildUrl: () => '/admin/user.php',
    forbiddenHeading: 'Browse list of users',
  },
  {
    label: 'site administration settings',
    buildUrl: () => '/admin/settings.php?section=optionalsubsystems',
    forbiddenHeading: 'Advanced features',
  },
];
