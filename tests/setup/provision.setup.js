import { test as setup, expect } from '@playwright/test';
import { Provisioner } from '../../utils/provisioner.js';

setup('provision Moodle sandbox web services and admin token', async ({ page, request }) => {
  setup.setTimeout(180_000);
  const result = await new Provisioner(page, request).run();
  expect(result.adminToken).toBeTruthy();
});
