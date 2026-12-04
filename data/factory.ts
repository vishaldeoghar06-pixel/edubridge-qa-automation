import { MoodleApi } from '../api/moodle-api';
import { SandboxResetError } from '../utils/sandbox';
import { env } from '../utils/env';
import { buildCategory, buildCourse, buildUser } from './builders';
import type {
  CategoryInput,
  CourseInput,
  CourseRole,
  CreatedCategory,
  CreatedCourse,
  CreatedUser,
  UserInput,
} from './types';

const ROLE_IDS: Record<CourseRole, number> = {
  student: env.MOODLE_ROLE_STUDENT_ID,
  editingteacher: env.MOODLE_ROLE_EDITINGTEACHER_ID,
};

/**
 * Creates test data through the API and remembers it, so the fixture can delete everything in
 * reverse dependency order after the test - pass or fail. Deleting a course also removes its
 * enrolments and activities, so only courses, users and categories are tracked.
 */
export class TestDataFactory {
  private readonly courses: number[] = [];
  private readonly users: number[] = [];
  private readonly categories: number[] = [];

  constructor(
    readonly api: MoodleApi,
    private readonly workerIndex: number,
  ) {}

  async category(overrides: Partial<CategoryInput> = {}): Promise<CreatedCategory> {
    const input = buildCategory(this.workerIndex, overrides);
    const id = await this.api.createCategory(input);
    this.categories.push(id);
    return { ...input, id };
  }

  /** Creates a course; a fresh category is created too unless `categoryid` is given. */
  async course(overrides: Partial<CourseInput> = {}): Promise<CreatedCourse> {
    const categoryid = overrides.categoryid ?? (await this.category()).id;
    const input = buildCourse(this.workerIndex, categoryid, overrides);
    const id = await this.api.createCourse(input);
    this.courses.push(id);
    return { ...input, id };
  }

  async user(overrides: Partial<UserInput> = {}): Promise<CreatedUser> {
    const input = buildUser(this.workerIndex, overrides);
    const id = await this.api.createUser(input);
    this.users.push(id);
    return { ...input, id, fullname: `${input.firstname} ${input.lastname}` };
  }

  async enrol(userId: number, courseId: number, role: CourseRole = 'student'): Promise<void> {
    await this.api.enrol(userId, courseId, ROLE_IDS[role]);
  }

  /** Lets a test register something it created through the UI so it is cleaned up too. */
  track(kind: 'course' | 'user', id: number): void {
    (kind === 'course' ? this.courses : this.users).push(id);
  }

  get createdIds(): { courses: number[]; users: number[]; categories: number[] } {
    return { courses: [...this.courses], users: [...this.users], categories: [...this.categories] };
  }

  /**
   * Best-effort cleanup that never masks the test result:
   * - a SandboxResetError means the hourly reset already deleted everything -> nothing to do;
   * - any other failure is collected and reported once, and the final sweep in the
   *   cleanup-verify project catches whatever is left.
   */
  async cleanup(): Promise<string[]> {
    const problems: string[] = [];
    const attempt = async (label: string, action: () => Promise<unknown>): Promise<boolean> => {
      try {
        await action();
        return true;
      } catch (error: unknown) {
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
