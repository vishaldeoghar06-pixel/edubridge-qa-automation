import { test as teardown, expect } from '@playwright/test';
import { buildEvaluationReport } from '../../ai/eval/report.js';

teardown('generate AI evaluation summary report', async ({}, testInfo) => {
  const report = buildEvaluationReport();

  await testInfo.attach('ai-evaluation.md', {
    body: report.markdown,
    contentType: 'text/markdown',
  });
  await testInfo.attach('ai-evaluation.html', {
    body: report.html,
    contentType: 'text/html',
  });

  expect(report.totalChecks).toBeGreaterThan(0);
  expect(report.totalPassed).toBe(report.totalChecks);
});
