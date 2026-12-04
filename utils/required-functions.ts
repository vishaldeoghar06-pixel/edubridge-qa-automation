/** Web-service functions the custom external service must expose for the suites to run. */
export const SERVICE_NAME = 'EduBridge QA automation';
export const SERVICE_SHORTNAME = 'edubridge_qa';

export const REQUIRED_FUNCTIONS = [
  'core_webservice_get_site_info',
  'core_course_create_categories',
  'core_course_get_categories',
  'core_course_delete_categories',
  'core_course_create_courses',
  'core_course_get_courses_by_field',
  'core_course_search_courses',
  'core_course_get_contents',
  'core_course_delete_courses',
  'core_user_create_users',
  'core_user_get_users_by_field',
  'core_user_get_users',
  'core_user_delete_users',
  'enrol_manual_enrol_users',
  'enrol_manual_unenrol_users',
  'core_enrol_get_enrolled_users',
  'mod_assign_get_assignments',
  'mod_page_get_pages_by_courses',
  'mod_quiz_get_quizzes_by_courses',
] as const;

/** Deliberately NOT in the service: used by the "function not in your service" negative test. */
export const FUNCTION_OUTSIDE_SERVICE = 'core_cohort_create_cohorts';
