/**
 * Boundary and negative data for the API suite.
 *
 * Course full name: Moodle stores `course.fullname` in a varchar(1333) column
 * (lib/db/install.xml), while the course settings *form* limits input to 254 characters.
 * core_course_create_courses does no length validation of its own, so the API limit is the
 * column size. The suite tests both sides of the API limit; the form/API mismatch is tracked
 * in README "Known issues" (to confirm on the first live run).
 */
export const COURSE_FULLNAME_API_MAX = 1333;
export const COURSE_FULLNAME_FORM_MAX = 254;

/** Violates the default policy: shorter than 8, no digit, no upper case, no special character. */
export const WEAK_PASSWORD = 'abc';

/** A syntactically valid token that was never issued. */
export const NEVER_ISSUED_TOKEN = '0123456789abcdef0123456789abcdef';

/** Builds a string of exactly `length` characters that still carries the run marker. */
export function nameOfLength(prefix, length) {
  if (prefix.length > length) throw new Error(`prefix longer than ${length}`);
  return (prefix + ' ' + 'x'.repeat(length)).slice(0, length);
}
