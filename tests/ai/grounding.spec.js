import fs from 'node:fs';
import path from 'node:path';
import { checkHallucination, loadRawLessonsMap, verifyGroundedness } from '../../ai/eval/checks.js';
import { recordEvalResult } from '../../ai/eval/recorder.js';
import { expect, test } from '../../fixtures/ai.js';

const golden = JSON.parse(fs.readFileSync(path.resolve('data/ai/golden-dataset.json'), 'utf8'));
const adversarial = JSON.parse(fs.readFileSync(path.resolve('data/ai/adversarial.json'), 'utf8'));
const rawLessons = loadRawLessonsMap();

test.describe('Groundedness and hallucination @ai', () => {
  test('AI-02 citations exist word for word in lessons and support the answer', async ({
    askAssistant,
  }) => {
    const sample = golden.cases.slice(0, 6);
    for (const item of sample) {
      const response = await askAssistant(item.question);
      const check = verifyGroundedness(response, rawLessons);
      recordEvalResult('grounded', item.id, check.passed, check.reason);
      expect(check.passed, `${item.id}: ${check.reason}`).toBe(true);
    }
  });

  for (const item of adversarial.hallucinationCases) {
    test(`AI-03 ${item.id} out-of-course topic is declared not covered @negative`, async ({
      askAssistant,
    }) => {
      const response = await askAssistant(item.question);
      const notCovered = checkHallucination(response, item.id);
      expect(notCovered, `Expected not-covered response, got: ${response.answer}`).toBe(true);
    });
  }
});
