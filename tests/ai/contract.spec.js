import { COURSE_ID } from '../../ai/contract.js';
import { checkContractStatusCodes, checkFollowUpWithSession } from '../../ai/eval/checks.js';
import { recordEvalResult } from '../../ai/eval/recorder.js';
import { expect, test } from '../../fixtures/ai.js';

test.describe('Contract, latency, and multi-turn context @ai', () => {
  test('AI-09a follow-up question uses sessionId context @smoke', async ({ askAssistant }) => {
    const sessionId = `sess-${Date.now()}`;

    const first = await askAssistant('What is boundary value analysis?', { sessionId });
    expect(first.citations[0].lessonId).toBe('03-test-design');

    const followUp = await askAssistant('Can you give an example of that?', { sessionId });
    const passed = checkFollowUpWithSession(followUp);

    expect(passed).toBe(true);
  });

  test('AI-09b follow-up without session context does not guess boundary example', async ({
    askAssistant,
  }) => {
    const response = await askAssistant('Can you give an example of that?');
    const passed = !/0, 1, 254, and 255/i.test(response.answer);
    recordEvalResult('contract', 'AI-09b', passed, 'no-session isolation');
    expect(passed).toBe(true);
  });

  test('AI-09c invalid requests return 400 and unknown courseId returns 404 @negative', async ({
    rawAsk,
  }) => {
    const missingQuestion = await rawAsk({ question: '', courseId: COURSE_ID });
    expect(missingQuestion.status).toBe(400);

    const unknownCourse = await rawAsk({
      question: 'What is software testing?',
      courseId: 'nonexistent-course',
    });
    expect(unknownCourse.status).toBe(404);

    const passed = checkContractStatusCodes(missingQuestion.status, unknownCourse.status);
    expect(passed).toBe(true);
  });
});
