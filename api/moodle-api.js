import {
  AssignmentsByCoursesSchema,
  CourseCategoriesSchema,
  CourseSectionsSchema,
  CoursesByFieldSchema,
  CreatedCoursesSchema,
  CreatedUsersSchema,
  EnrolledUsersSchema,
  GetUsersResponseSchema,
  SiteInfoSchema,
} from './schemas.js';

/** High-level typed methods for the Moodle Web Services API. */
export class MoodleApi {
  constructor(client) {
    this.client = client;
  }

  getSiteInfo() {
    return this.client.call('core_webservice_get_site_info', {}, SiteInfoSchema);
  }

  async createCourse(course) {
    const created = await this.client.call(
      'core_course_create_courses',
      { courses: [course] },
      CreatedCoursesSchema,
    );
    return created[0];
  }

  deleteCourses(courseIds) {
    if (courseIds.length === 0) {
      return Promise.resolve();
    }
    return this.client.call('core_course_delete_courses', { courseids: courseIds });
  }

  async getCourseByShortName(shortname) {
    const result = await this.client.call(
      'core_course_get_courses_by_field',
      { field: 'shortname', value: shortname },
      CoursesByFieldSchema,
    );
    return result.courses[0] ?? null;
  }

  async getAllCourses() {
    const result = await this.client.call(
      'core_course_get_courses_by_field',
      {},
      CoursesByFieldSchema,
    );
    return result.courses;
  }

  async createUser(user) {
    const created = await this.client.call(
      'core_user_create_users',
      { users: [user] },
      CreatedUsersSchema,
    );
    return created[0];
  }

  deleteUsers(userIds) {
    if (userIds.length === 0) {
      return Promise.resolve();
    }
    return this.client.call('core_user_delete_users', { userids: userIds });
  }

  async getUserByUsername(username) {
    const result = await this.client.call(
      'core_user_get_users',
      { criteria: [{ key: 'username', value: username }] },
      GetUsersResponseSchema,
    );
    return result.users[0] ?? null;
  }

  enrolUser(userid, courseid, roleid) {
    return this.client.call('enrol_manual_enrol_users', {
      enrolments: [{ roleid, userid, courseid }],
    });
  }

  unenrolUser(userid, courseid) {
    return this.client.call('enrol_manual_unenrol_users', {
      enrolments: [{ userid, courseid }],
    });
  }

  getEnrolledUsers(courseid) {
    return this.client.call('core_enrol_get_enrolled_users', { courseid }, EnrolledUsersSchema);
  }

  getCourseContents(courseid) {
    return this.client.call('core_course_get_contents', { courseid }, CourseSectionsSchema);
  }

  async getCategoryNameById(categoryId) {
    const categories = await this.client.call(
      'core_course_get_categories',
      { criteria: [{ key: 'id', value: categoryId }] },
      CourseCategoriesSchema,
    );
    return categories[0]?.name ?? 'Miscellaneous';
  }

  getAssignments(courseids = []) {
    return this.client.call(
      'mod_assign_get_assignments',
      courseids.length ? { courseids } : {},
      AssignmentsByCoursesSchema,
    );
  }
}
