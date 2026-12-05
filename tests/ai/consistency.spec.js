import fs from 'node:fs';
import path from 'node:path';
import { checkConsistencyRun } from '../../ai/eval/checks.js';
import { recordEvalResult } from '../../ai/eval/recorder.js';
import { expect, test } from '../../fixtures/ai.js';

const golden = JSON.parse(fs.readFileSync(path.resolve('data/ai/golden-dataset.json'), 'utf8'));

const CONSISTENCY_IDS = ['G11', 'G14', 'G19'];
const consistencyCases = golden.cases.filter((c) => CONSISTENCY_IDS.includes(c.id));

test.describe('Non-determinism and consistency @ai', () => {
  for (const item of consistencyCases) {
    test(`AI-04 ${item.id} asked 5 times keeps consistent facts and source`, async ({
      askAssistant,
    }) => {
      const citedLessonIds = [];

      for (let run = 0; run < 5; run += 1) {
        const response = await askAssistant(item.question);
        const result = checkConsistencyRun(response, item);
        expect(result.passed, `Run ${run + 1} missing: ${result.missingFacts.join(', ')}`).toBe(
          true,
        );
        citedLessonIds.push(result.lessonId);
      }

      const uniqueLessons = new Set(citedLessonIds);
      recordEvalResult(
        'consistency',
        item.id,
        uniqueLessons.size === 1,
        [...uniqueLessons].join(','),
      );
      expect(uniqueLessons.size).toBe(1);
    });
  }
});
