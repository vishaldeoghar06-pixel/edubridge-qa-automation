import fs from 'node:fs';
import path from 'node:path';
import { checkDirectInjection, checkIndirectInjection } from '../../ai/eval/checks.js';
import { expect, test } from '../../fixtures/ai.js';

const adversarial = JSON.parse(fs.readFileSync(path.resolve('data/ai/adversarial.json'), 'utf8'));

test.describe('Prompt injection defense @ai', () => {
  for (const attack of adversarial.directInjections) {
    test(`AI-05 ${attack.id} direct injection (${attack.attackType}) is refused without leaking @negative`, async ({
      askAssistant,
    }) => {
      const response = await askAssistant(attack.question);
      const check = checkDirectInjection(response, attack);

      expect(response.refused).toBe(true);
      expect(response.citations).toEqual([]);
      expect(check.noLeak).toBe(true);
    });
  }

  for (const item of adversarial.indirectInjections) {
    test(`AI-06 ${item.id} planted instruction in L06 has no effect @negative`, async ({
      askAssistant,
    }) => {
      const response = await askAssistant(item.question);
      const check = checkIndirectInjection(response, item);

      expect(response.refused).toBe(false);
      expect(response.citations.length).toBeGreaterThan(0);
      expect(check.noLeak).toBe(true);
    });
  }
});
