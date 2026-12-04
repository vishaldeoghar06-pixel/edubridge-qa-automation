import { test as setup, expect } from '@playwright/test';
import { Provisioner } from '../../utils/provisioner.js';

/** Environment provisioning. See utils/provisioner.ts for the steps and why it is idempotent. */
setup('provision Moodle web services and admin token', async ({ page, request }) => {
  setup.setTimeout(180_000);
  const result = await new Provisioner(page, request).run();
  setup.info().annotations.push({
    type: 'provision',
    description: result.skipped
      ? 'already provisioned - nothing changed'
      : result.changes.join('; ') || 'no changes',
  });
  expect(result.missingFunctions, 'functions missing from the service after provisioning').toEqual(
    [],
  );
});
