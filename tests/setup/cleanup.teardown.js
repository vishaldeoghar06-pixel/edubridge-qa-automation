import { test as teardown, expect } from '@playwright/test';
import { verifyRunCleanup } from '../../data/shared/sweeper.js';
import { runId } from '../../utils/run-id.js';

teardown('verify no run data was left on the Moodle site', async ({ request }) => {
  const result = await verifyRunCleanup(request, runId);

  expect(result.leftoverCourseNames, 'leftover courses from this run').toEqual([]);
  expect(result.leftoverUsernames, 'leftover users from this run').toEqual([]);
});
