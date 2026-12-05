import { MoodleInvalidTokenError, SandboxResetError } from '../../api/errors.js';
import { env } from '../../utils/env.js';
import { buildCourse, buildUser } from './builders.js';

/**
 * Creates Moodle test records via the API and tracks them so every test cleans up its own data.
 */
export class TestDataFactory {
  constructor(api, workerIndex = 0) {
    this.api = api;
    this.workerIndex = workerIndex;
    this.createdCourseIds = [];
    this.createdUserIds = [];
  }

  /** Create a unique course and register it for cleanup. */
  async course(overrides = {}) {
    const input = buildCourse(this.workerIndex, overrides);
    const created = await this.api.createCourse(input);
    this.createdCourseIds.push(created.id);
    return { ...input, id: created.id };
  }

  /** Create a unique user and register it for cleanup. */
  async user(overrides = {}) {
    const input = buildUser(this.workerIndex, overrides);
    const created = await this.api.createUser(input);
    this.createdUserIds.push(created.id);
    return { ...input, id: created.id };
  }

  /** Enrol a user in a course as 'student' or 'teacher'. */
  async enrol(userId, courseId, role = 'student') {
    const roleId =
      role === 'teacher' ? env.MOODLE_ROLE_EDITINGTEACHER_ID : env.MOODLE_ROLE_STUDENT_ID;
    await this.api.enrolUser(userId, courseId, roleId);
  }

  /** Delete all courses and users created during this test. */
  async cleanup() {
    try {
      if (this.createdCourseIds.length > 0) {
        await this.api.deleteCourses([...this.createdCourseIds].reverse());
        this.createdCourseIds = [];
      }
      if (this.createdUserIds.length > 0) {
        await this.api.deleteUsers([...this.createdUserIds].reverse());
        this.createdUserIds = [];
      }
    } catch (error) {
      // If the hourly sandbox reset wiped the site mid-test, nothing remains to clean up.
      if (error instanceof MoodleInvalidTokenError || error instanceof SandboxResetError) {
        return;
      }
      throw error;
    }
  }
}
