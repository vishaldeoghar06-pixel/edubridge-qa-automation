import type { MoodleApi } from '../api/moodle-api';
import { MoodleInvalidTokenError } from '../api/errors';
import { SandboxResetError } from '../utils/sandbox';
import { DATA_PREFIX, runId } from '../utils/run-id';

export interface Leftovers {
  courses: string[];
  users: string[];
}

export interface SweepResult {
  swept: Leftovers;
  remaining: Leftovers;
  /** Set when the site was reset during the run: everything is gone already. */
  resetDetected?: string;
}

/**
 * Finds and deletes data created by *this run only* (keyed on the run id, so parallel shards
 * and other people's data on the shared sandbox are never touched), then searches again.
 */
export class RunDataSweeper {
  /** Every short name and username this run creates starts with this prefix. */
  readonly prefix = `${DATA_PREFIX.toLowerCase()}${runId}`;

  constructor(private readonly api: MoodleApi) {}

  private async find() {
    const courses = (await this.api.searchCourses(this.prefix)).courses.filter((c) =>
      c.shortname.startsWith(this.prefix),
    );
    const { users } = await this.api.findUsersByEmail(`${this.prefix}%@example.com`);
    return { courses, users };
  }

  async sweepAndVerify(): Promise<SweepResult> {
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
    } catch (error: unknown) {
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
