import {
  AssignmentsResponseSchema,
  CategoriesSchema,
  CourseContentsSchema,
  CoursesByFieldSchema,
  CreateCoursesResponseSchema,
  CreatedCategorySchema,
  CreateUsersResponseSchema,
  DeleteCoursesSchema,
  EnrolledUsersSchema,
  GetUsersSchema,
  PagesResponseSchema,
  QuizzesResponseSchema,
  SearchCoursesSchema,
  SiteInfoSchema,
  UsersSchema,
  VoidSchema,
  WarningListSchema,
} from './schemas/moodle.js';

/**
 * Thin, typed facade over MoodleClient: one method per Moodle function the suites need.
 * Tests and the data factory use this; only the client knows about HTTP.
 */
export class MoodleApi {
  constructor(client) {
    this.client = client;
  }

  siteInfo() {
    return this.client.call('core_webservice_get_site_info', {}, SiteInfoSchema);
  }

  // ---- categories
  async createCategory(input) {
    const [created] = await this.client.call(
      'core_course_create_categories',
      {
        categories: [{ name: input.name, parent: input.parent ?? 0, idnumber: input.idnumber }],
      },
      CreatedCategorySchema,
    );
    return required(created, 'category').id;
  }

  getCategories(ids) {
    return this.client.call(
      'core_course_get_categories',
      {
        criteria: [{ key: 'ids', value: ids.join(',') }],
        addsubcategories: false,
      },
      CategoriesSchema,
    );
  }

  deleteCategory(id) {
    return this.client.call(
      'core_course_delete_categories',
      {
        categories: [{ id, recursive: 1 }],
      },
      VoidSchema,
    );
  }

  // ---- courses
  async createCourse(input) {
    const [created] = await this.client.call(
      'core_course_create_courses',
      {
        courses: [
          {
            fullname: input.fullname,
            shortname: input.shortname,
            categoryid: input.categoryid,
            summary: input.summary,
            format: input.format,
            numsections: input.numsections,
            enablecompletion: input.enablecompletion,
            visible: input.visible ?? true,
          },
        ],
      },
      CreateCoursesResponseSchema,
    );
    return required(created, 'course').id;
  }

  async getCourseBy(field, value) {
    const { courses } = await this.client.call(
      'core_course_get_courses_by_field',
      { field, value },
      CoursesByFieldSchema,
    );
    return courses[0];
  }

  searchCourses(text) {
    return this.client.call(
      'core_course_search_courses',
      { criterianame: 'search', criteriavalue: text, perpage: 100 },
      SearchCoursesSchema,
    );
  }

  deleteCourses(ids) {
    return this.client.call('core_course_delete_courses', { courseids: ids }, DeleteCoursesSchema);
  }

  getContents(courseId) {
    return this.client.call(
      'core_course_get_contents',
      { courseid: courseId },
      CourseContentsSchema,
    );
  }

  // ---- users
  async createUser(input) {
    const [created] = await this.client.call(
      'core_user_create_users',
      {
        users: [
          {
            username: input.username,
            password: input.password,
            firstname: input.firstname,
            lastname: input.lastname,
            email: input.email,
          },
        ],
      },
      CreateUsersResponseSchema,
    );
    return required(created, 'user').id;
  }

  async getUserByUsername(username) {
    const users = await this.client.call(
      'core_user_get_users_by_field',
      { field: 'username', values: [username] },
      UsersSchema,
    );
    return users[0];
  }

  /** Users whose email matches (`%` wildcards allowed) - used by the leftover-data sweep. */
  findUsersByEmail(pattern) {
    return this.client.call(
      'core_user_get_users',
      {
        criteria: [{ key: 'email', value: pattern }],
      },
      GetUsersSchema,
    );
  }

  deleteUsers(ids) {
    return this.client.call('core_user_delete_users', { userids: ids }, VoidSchema);
  }

  // ---- enrolments
  enrol(userId, courseId, roleId) {
    return this.client.call(
      'enrol_manual_enrol_users',
      {
        enrolments: [{ roleid: roleId, userid: userId, courseid: courseId }],
      },
      VoidSchema,
    );
  }

  unenrol(userId, courseId) {
    return this.client.call(
      'enrol_manual_unenrol_users',
      {
        enrolments: [{ userid: userId, courseid: courseId }],
      },
      VoidSchema,
    );
  }

  enrolledUsers(courseId) {
    return this.client.call(
      'core_enrol_get_enrolled_users',
      { courseid: courseId },
      EnrolledUsersSchema,
    );
  }

  // ---- activities
  assignments(courseIds = []) {
    return this.client.call(
      'mod_assign_get_assignments',
      { courseids: courseIds },
      AssignmentsResponseSchema,
    );
  }

  pages(courseIds) {
    return this.client.call(
      'mod_page_get_pages_by_courses',
      { courseids: courseIds },
      PagesResponseSchema,
    );
  }

  quizzes(courseIds) {
    return this.client.call(
      'mod_quiz_get_quizzes_by_courses',
      { courseids: courseIds },
      QuizzesResponseSchema,
    );
  }

  /** Student-side seeding: save online text then submit, as the mobile app does. */
  async submitOnlineText(assignId, text) {
    await this.client.call(
      'mod_assign_save_submission',
      {
        assignmentid: assignId,
        plugindata: {
          onlinetext_editor: {
            text,
            format: 1,
            itemid: 0,
          },
        },
      },
      WarningListSchema,
    );
    await this.client.call(
      'mod_assign_submit_for_grading',
      { assignmentid: assignId, acceptsubmissionstatement: true },
      WarningListSchema,
    );
  }
}

function required(value, what) {
  if (value === undefined) throw new Error(`Moodle returned an empty list when creating a ${what}`);
  return value;
}
