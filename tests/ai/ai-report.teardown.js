import fs from 'node:fs';
import path from 'node:path';
import { test as teardown, expect } from '@playwright/test';
import { buildEvaluation, toHtml, toMarkdown } from '../../ai/eval/report.js';
import { env } from '../../utils/env.js';
import golden from '../../data/ai/golden-dataset.json' with { type: 'json' };

/**
 * Runs after the `ai` project. Aggregates every recorded check into pass rates per category,
 * writes reports/ai-eval/ai-evaluation.{md,html} and attaches both to this test, so the
 * evaluation report is part of the Playwright HTML report.
 */
teardown('build the AI evaluation report', async ({}, testInfo) => {
  const evaluation = buildEvaluation(testInfo.project.outputDir);
  const meta = {
    mode: env.AI_MODE,
    generatedAt: new Date().toISOString(),
    datasetVersion: golden.version,
  };
  const markdown = toMarkdown(evaluation, meta);
  const html = toHtml(evaluation, meta);

  const outDir = path.resolve(import.meta.dirname, '..', '..', 'reports', 'ai-eval');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'ai-evaluation.md'), markdown);
  fs.writeFileSync(path.join(outDir, 'ai-evaluation.html'), html);
  fs.writeFileSync(
    path.join(outDir, 'ai-evaluation.json'),
    JSON.stringify({ meta, ...evaluation }, null, 2),
  );
  await testInfo.attach('ai-evaluation.html', { body: html, contentType: 'text/html' });
  await testInfo.attach('ai-evaluation.md', { body: markdown, contentType: 'text/markdown' });

  expect(evaluation.total, 'evaluation records were collected').toBeGreaterThan(0);
});
