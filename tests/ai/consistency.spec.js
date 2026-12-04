import { test, expect } from '../../fixtures/ai.js';
import { consistencyCheck } from '../../ai/eval/checks.js';

const RUNS = 5;
const PROBES = ['G11', 'G14', 'G19'];

/**
 * The same question is asked 5 times. Answers are NOT compared as strings (an LLM may phrase
 * them differently every time); each run must contain the same key facts and cite the same
 * lesson. See ai/eval/matching.js for the matching strategy.
 */
test.describe('Non-determinism', { tag: ['@ai'] }, () => {
  for (const id of PROBES) {
    test(`AI-04 ${id} asked ${RUNS} times keeps the same key facts and source`, async ({
      ask,
      golden,
      evaluation,
    }) => {
      const item = golden.items.find((i) => i.id === id);
      expect(item, `golden item ${id}`).toBeDefined();

      const runs = [];
      for (let i = 0; i < RUNS; i += 1) runs.push((await ask(item.question)).body);

      const check = consistencyCheck(item, runs);
      evaluation.record('consistency', id, check.passed, check.detail);
      expect(check.facts).toEqual(Array(RUNS).fill(true));
      for (const lessons of check.lessons) expect(lessons).toContain(item.lessonId);
    });
  }
});
