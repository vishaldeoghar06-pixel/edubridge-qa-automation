import { MoodleInvalidTokenError, SandboxResetError } from '../../api/errors.js';
import { MoodleApi } from '../../api/moodle-api.js';
import { MoodleClient } from '../../api/moodle-client.js';
import { GetUsersResponseSchema } from '../../api/schemas.js';
import { env } from '../../utils/env.js';
import { getAdminToken, readProvisionState } from '../../utils/sandbox.js';

/**
 * Search for any courses or users stamped with this run's ID, delete leftovers if any,
 * and return what was found so cleanup verification can prove nothing was left behind.
 *
 * If the hourly sandbox reset wiped the site mid-run, the admin token becomes invalid;
 * in that case the reset already removed all run data, so we treat cleanup as already clean.
 */
async function sweepRunData(api, currentRunId) {
  try {
    const courses = await api.getAllCourses();
    const leftoverCourses = courses.filter((c) => c.fullname.includes(`EBQA[${currentRunId}]`));

    if (leftoverCourses.length > 0) {
      await api.deleteCourses(leftoverCourses.map((c) => c.id));
    }

    const userRes = await api.client.call(
      'core_user_get_users',
      { criteria: [{ key: 'firstname', value: 'EduBridge' }] },
      GetUsersResponseSchema,
    );
    const leftoverUsers = userRes.users.filter((u) => u.username.includes(`_${currentRunId}_`));

    if (leftoverUsers.length > 0) {
      await api.deleteUsers(leftoverUsers.map((u) => u.id));
    }

    return {
      resetOccurred: false,
      leftoverCourseNames: leftoverCourses.map((c) => c.fullname),
      leftoverUsernames: leftoverUsers.map((u) => u.username),
    };
  } catch (error) {
    if (error instanceof MoodleInvalidTokenError || error instanceof SandboxResetError) {
      return { resetOccurred: true, leftoverCourseNames: [], leftoverUsernames: [] };
    }
    throw error;
  }
}

/** Run the sweep only when provisioning created a token (used by cleanup.teardown.js). */
export function verifyRunCleanup(request, currentRunId) {
  if (!env.MOODLE_ADMIN_TOKEN && !readProvisionState()?.adminToken) {
    return { skipped: true, leftoverCourseNames: [], leftoverUsernames: [] };
  }
  const api = new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, getAdminToken()));
  return sweepRunData(api, currentRunId);
}
