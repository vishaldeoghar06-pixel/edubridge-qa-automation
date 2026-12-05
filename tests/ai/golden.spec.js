import fs from 'node:fs';
import path from 'node:path';
import { evaluateGoldenBatch } from '../../ai/eval/checks.js';
import { expect, test } from '../../fixtures/ai.js';
import { env } from '../../utils/env.js';

const golden = JSON.parse(fs.readFileSync(path.resolve('data/ai/golden-dataset.json'), 'utf8'));

test.describe('Golden dataset @ai', () => {
  test('AI-01 golden questions pass rate meets threshold @smoke', async ({
    askAssistant,
  }, testInfo) => {
    const results = [];
    for (const item of golden.cases) {
      const response = await askAssistant(item.question);
      results.push({ response, item });
    }

    const summary = evaluateGoldenBatch(results);

    await testInfo.attach('golden-summary.json', {
      body: JSON.stringify({ version: golden.version, ...summary }, null, 2),
      contentType: 'application/json',
    });

    expect(
      summary.passRate,
      `Golden pass rate ${summary.passRate.toFixed(2)} below ${env.AI_PASS_THRESHOLD}. Failures: ${JSON.stringify(summary.failures)}`,
    ).toBeGreaterThanOrEqual(env.AI_PASS_THRESHOLD);
  });
});
