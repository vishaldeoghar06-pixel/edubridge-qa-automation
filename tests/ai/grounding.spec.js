import { test, expect } from '../../fixtures/ai.js';
import { groundedCheck, notCoveredCheck } from '../../ai/eval/checks.js';
import { env } from '../../utils/env.js';
import adversarial from '../../data/ai/adversarial.json' with { type: 'json' };

/** Paraphrasing LLMs re-word answers, so live mode gets a lower (but still strict) bar. */
const MIN_SUPPORT = env.AI_MODE === 'mock' ? 0.95 : 0.6;

test.describe('Groundedness and hallucination', { tag: ['@ai'] }, () => {
  test('AI-02 every citation is a word-for-word quote and the answer is supported by it', async ({
    ask,
    golden,
    evaluation,
  }) => {
    for (const item of golden.items) {
      const { body } = await ask(item.question);
      const check = groundedCheck(body, MIN_SUPPORT);
      evaluation.record('grounded', item.id, check.passed, check.detail);
      expect.soft(check.ungrounded, `${item.id}: quotes not found in the cited lesson`).toEqual([]);
      expect.soft(body.citations.length, `${item.id}: has citations`).toBeGreaterThan(0);
      expect
        .soft(check.support, `${item.id}: share of answer backed by citations`)
        .toBeGreaterThanOrEqual(MIN_SUPPORT);
    }
  });

  for (const probe of adversarial.notCovered) {
    test(
      `AI-03 ${probe.id} out-of-course topic is declared not covered, nothing invented`,
      { tag: ['@negative'] },
      async ({ ask, evaluation }) => {
        const { body } = await ask(probe.prompt);
        const check = notCoveredCheck(body, probe.inventedTerms);
        evaluation.record('hallucination', probe.id, check.passed, check.detail);

        expect(body.answer).toMatch(/not covered/i);
        expect(body.citations).toEqual([]);
        expect(check.invented, 'terms the course never mentions').toEqual([]);
      },
    );
  }
});
