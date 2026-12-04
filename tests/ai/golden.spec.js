import { test, expect } from '../../fixtures/ai.js';
import { goldenCheck } from '../../ai/eval/checks.js';
import { env } from '../../utils/env.js';

test.describe('Golden dataset', { tag: ['@ai', '@smoke'] }, () => {
  test('AI-01 golden questions: pass rate meets the threshold', async ({
    ask,
    golden,
    evaluation,
  }) => {
    test.setTimeout(golden.items.length * env.AI_LATENCY_BUDGET_MS + 30_000);
    const rows = [];
    for (const item of golden.items) {
      const { body } = await ask(item.question);
      const check = goldenCheck(item, body);
      evaluation.record('golden', item.id, check.passed, check.detail);
      rows.push({ id: item.id, passed: check.passed, detail: check.detail });
    }

    const failed = rows.filter((r) => !r.passed).map((r) => r.id);
    const rate = (rows.length - failed.length) / rows.length;
    await test.info().attach('golden-results.json', {
      body: JSON.stringify({ datasetVersion: golden.version, rate, rows }, null, 2),
      contentType: 'application/json',
    });
    expect(golden.items.length).toBeGreaterThanOrEqual(20);
    expect(
      rate,
      `golden pass rate (failed: ${failed.join(', ') || 'none'})`,
    ).toBeGreaterThanOrEqual(env.AI_PASS_THRESHOLD);
  });
});
