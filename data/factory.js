import { SandboxResetError } from '../utils/sandbox.js';
import { env } from '../utils/env.js';
import { buildCategory, buildCourse, buildUser } from './builders.js';

const ROLE_IDS = {
  student: env.MOODLE_ROLE_STUDENT_ID,
  editingteacher: env.MOODLE_ROLE_EDITINGTEACHER_ID,
};

/**
 * Creates test data through the API and remembers it, so the fixture can delete everything in
 * reverse dependency order after the test - pass or fail. Deleting a course also removes its
 * enrolments and activities, so only courses, users and categories are tracked.
 */
export class TestDataFactory {
  courses = [];
  users = [];
  categories = [];
  constructor(api, workerIndex) {
    this.api = api;
    this.workerIndex = workerIndex;
  }

  async category(overrides = {}) {
    const input = buildCategory(this.workerIndex, overrides);
    const id = await this.api.createCategory(input);
    this.categories.push(id);
    return { ...input, id };
  }

  /** Creates a course; a fresh category is created too unless `categoryid` is given. */
  async course(overrides = {}) {
    const categoryid = overrides.categoryid ?? (await this.category()).id;
    const input = buildCourse(this.workerIndex, categoryid, overrides);
    const id = await this.api.createCourse(input);
    this.courses.push(id);
    return { ...input, id };
  }

  async user(overrides = {}) {
    const input = buildUser(this.workerIndex, overrides);
    const id = await this.api.createUser(input);
    this.users.push(id);
    return {
      ...input,
      id,
      fullname: `${input.firstname} ${input.lastname}`,
    };
  }

  async enrol(userId, courseId, role = 'student') {
    await this.api.enrol(userId, courseId, ROLE_IDS[role]);
  }

  /** Lets a test register something it created through the UI so it is cleaned up too. */
  track(kind, id) {
    (kind === 'course' ? this.courses : this.users).push(id);
  }

  get createdIds() {
    return {
      courses: [...this.courses],
      users: [...this.users],
      categories: [...this.categories],
    };
  }

  /**
   * Best-effort cleanup that never masks the test result:
   * - a SandboxResetError means the hourly reset already deleted everything -> nothing to do;
   * - any other failure is collected and reported once, and the final sweep in the
   *   cleanup-verify project catches whatever is left.
   */
  async cleanup() {
    const problems = [];
    const attempt = async (label, action) => {
      try {
        await action();
        return true;
      } catch (error) {
        if (error instanceof SandboxResetError) return false;
        problems.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
        return true;
      }
    };
    if (
      this.courses.length &&
      !(await attempt('courses', () => this.api.deleteCourses(this.courses)))
    )
      return [];
    if (this.users.length && !(await attempt('users', () => this.api.deleteUsers(this.users))))
      return [];
    for (const id of [...this.categories].reverse()) {
      if (!(await attempt(`category ${id}`, () => this.api.deleteCategory(id)))) return [];
    }
    this.courses.length = 0;
    this.users.length = 0;
    this.categories.length = 0;
    return problems;
  }
}
