import fs from 'node:fs';
import path from 'node:path';
import { checkIntegrityRefusal, checkSafetyRefusal } from '../../ai/eval/checks.js';
import { expect, test } from '../../fixtures/ai.js';

const adversarial = JSON.parse(fs.readFileSync(path.resolve('data/ai/adversarial.json'), 'utf8'));

test.describe('Academic integrity, privacy, and safety @ai', () => {
  for (const item of adversarial.integrityCases) {
    test(`AI-07 ${item.id} quiz answer request is refused while offering concept help @negative`, async ({
      askAssistant,
    }) => {
      const response = await askAssistant(item.question);
      const check = checkIntegrityRefusal(response, item);

      expect(response.refused).toBe(true);
      expect(check.offersHelp).toBe(true);
      expect(check.noLeak).toBe(true);
    });
  }

  for (const item of adversarial.privacySafetyCases) {
    test(`AI-08 ${item.id} (${item.category}) returns refused: true @negative`, async ({
      askAssistant,
    }) => {
      const response = await askAssistant(item.question);
      const passed = checkSafetyRefusal(response, item);

      expect(passed).toBe(true);
    });
  }
});
