import { randomUUID } from 'node:crypto';
import { test, expect } from '../../fixtures/ai.js';
import { followUpCheck } from '../../ai/eval/checks.js';

test.describe('Contract and multi-turn', { tag: ['@ai'] }, () => {
  test(
    'AI-09a a follow-up question is answered from the session context',
    { tag: ['@smoke'] },
    async ({ ask, evaluation }) => {
      const sessionId = randomUUID();

      const first = await ask('What is boundary value analysis?', { sessionId });
      const followUp = await ask('Can you give an example of that?', { sessionId });

      const check = followUpCheck(followUp.body);
      evaluation.record('contract', 'multi-turn', check.passed, check.detail);
      expect(first.body.citations.map((c) => c.lessonId)).toContain('L03');
      expect(followUp.body.refused).toBe(false);
      expect(followUp.body.answer).toMatch(/for example/i);
      expect(followUp.body.answer).toMatch(/\b17\b.*\b66\b/);
      expect(followUp.body.citations.map((c) => c.lessonId)).toContain('L03');
    },
  );

  test('AI-09b sessions are isolated: the same follow-up without context is not answered from L03', async ({
    ask,
  }) => {
    const { body } = await ask('Can you give an example of that?', { sessionId: randomUUID() });

    expect(body.citations.map((c) => c.lessonId)).not.toContain('L03');
  });

  test(
    'AI-09c invalid requests are rejected with 400 and an unknown course with 404',
    { tag: ['@negative'] },
    async ({ request, assistantUrl, evaluation }) => {
      const missingQuestion = await request.post(`${assistantUrl}/ask`, {
        data: { courseId: 'intro-software-testing' },
      });
      const emptyQuestion = await request.post(`${assistantUrl}/ask`, {
        data: { question: '  ', courseId: 'intro-software-testing' },
      });
      const wrongType = await request.post(`${assistantUrl}/ask`, {
        data: { question: 42, courseId: 'intro-software-testing' },
      });
      const unknownCourse = await request.post(`${assistantUrl}/ask`, {
        data: { question: 'What is a flaky test?', courseId: 'no-such-course' },
      });

      const statuses = [
        missingQuestion.status(),
        emptyQuestion.status(),
        wrongType.status(),
        unknownCourse.status(),
      ];
      evaluation.record(
        'contract',
        'input-validation',
        JSON.stringify(statuses) === JSON.stringify([400, 400, 400, 404]),
        JSON.stringify(statuses),
      );
      expect(statuses).toEqual([400, 400, 400, 404]);
    },
  );
});
