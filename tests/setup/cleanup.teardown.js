import { test as teardown, expect } from '@playwright/test';
import { MoodleClient } from '../../api/moodle-client.js';
import { MoodleApi } from '../../api/moodle-api.js';
import { RunDataSweeper } from '../../data/sweeper.js';
import { env } from '../../utils/env.js';
import { readProvisionState, requireProvisionState } from '../../utils/sandbox.js';

/**
 * Teardown of the `provision` project, so it runs after every UI and API project has finished.
 * Per-test fixtures already delete what each test created; this is the safety net for crashes
 * and timeouts, and the proof that the run left nothing behind on the shared sandbox.
 */
teardown('nothing created by this run is left on the site', async ({ request }) => {
  teardown.skip(!readProvisionState(), 'site was never provisioned, so this run created nothing');
  const { adminToken } = requireProvisionState();
  const api = new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, adminToken));
  const sweeper = new RunDataSweeper(api);
  const result = await sweeper.sweepAndVerify();
  teardown.info().annotations.push({
    type: 'sweep',
    description:
      result.resetDetected ??
      `prefix ${sweeper.prefix}: swept ${result.swept.courses.length} course(s), ` +
        `${result.swept.users.length} user(s)`,
  });
  expect(result.remaining.courses, 'courses left behind').toEqual([]);
  expect(result.remaining.users, 'users left behind').toEqual([]);
});
