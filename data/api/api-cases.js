/** Test data constants for Part C API automation. */

// Moodle's course.fullname database column accepts up to 1333 characters via WS API.
export const COURSE_FULLNAME_MAX = 1333;

export const INVALID_TOKEN = '00000000000000000000000000000000';

// A valid Moodle function intentionally excluded from our EduBridge QA custom service.
export const DISALLOWED_WS_FUNCTION = 'core_calendar_get_calendar_events';

export const WEAK_PASSWORD = 'weak';
