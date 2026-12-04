import { MoodleInvalidTokenError } from '../api/errors.js';
import { SandboxResetError } from '../utils/sandbox.js';
import { DATA_PREFIX, runId } from '../utils/run-id.js';

/**
 * Finds and deletes data created by *this run only* (keyed on the run id, so parallel shards
 * and other people's data on the shared sandbox are never touched), then searches again.
 */
export class RunDataSweeper {
  /** Every short name and username this run creates starts with this prefix. */
  prefix = `${DATA_PREFIX.toLowerCase()}${runId}`;
  constructor(api) {
    this.api = api;
  }

  async find() {
    const courses = (await this.api.searchCourses(this.prefix)).courses.filter((c) =>
      c.shortname.startsWith(this.prefix),
    );
    const { users } = await this.api.findUsersByEmail(`${this.prefix}%@example.com`);
    return { courses, users };
  }

  async sweepAndVerify() {
    try {
      const found = await this.find();
      if (found.courses.length) await this.api.deleteCourses(found.courses.map((c) => c.id));
      if (found.users.length) await this.api.deleteUsers(found.users.map((u) => u.id));
      const after = await this.find();
      return {
        swept: {
          courses: found.courses.map((c) => c.shortname),
          users: found.users.map((u) => u.username),
        },
        remaining: {
          courses: after.courses.map((c) => c.shortname),
          users: after.users.map((u) => u.username),
        },
      };
    } catch (error) {
      if (error instanceof SandboxResetError || error instanceof MoodleInvalidTokenError) {
        return {
          swept: { courses: [], users: [] },
          remaining: { courses: [], users: [] },
          resetDetected: error.message,
        };
      }
      throw error;
    }
  }
}
