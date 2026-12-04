import { test, expect } from '../../../fixtures/index.js';
import { buildAssignment, buildQuiz, expectedQuizGrade } from '../../../data/builders.js';
import { SUBMISSION_STATUS } from '../../../pages/assignment-pages.js';

test.describe('Student journeys', { tag: ['@regression'] }, () => {
  test(
    'UI-09 student submits online text and the status becomes Submitted for grading',
    { tag: ['@smoke'] },
    async ({ asStudent, factory, seeder, builtInUsers }, testInfo) => {
      const course = await factory.course();
      await factory.enrol(builtInUsers.student.id, course.id, 'student');
      const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));
      await asStudent.assignment.goto(assignment.cmid);
      await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);
      await asStudent.assignment.submitOnlineText(
        'Independent tests can run in any order and in parallel.',
      );
      await asStudent.assignment.expectStatus(SUBMISSION_STATUS.submitted);
    },
  );

  test(
    'UI-10 an empty online-text submission is blocked and the status does not change',
    { tag: ['@negative'] },
    async ({ asStudent, factory, seeder, builtInUsers }, testInfo) => {
      const course = await factory.course();
      await factory.enrol(builtInUsers.student.id, course.id, 'student');
      const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));
      await asStudent.assignment.goto(assignment.cmid);
      await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);
      await asStudent.assignment.submitOnlineText('');
      await expect(
        asStudent.assignment.validation.notification('Nothing was submitted'),
      ).toBeVisible();
      await asStudent.assignment.goto(assignment.cmid);
      await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);
      await expect(asStudent.assignment.submissionStatus).not.toContainText(
        SUBMISSION_STATUS.submitted,
      );
    },
  );

  test('UI-11 quiz with one right and one wrong answer shows the grade calculated from the quiz settings', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
    api,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const quizInput = buildQuiz(testInfo.workerIndex);
    const quiz = await seeder.quiz(course.id, quizInput);

    // Expected value comes from the quiz's real settings, not from a hard-coded "5.00".
    const settings = (await api.quizzes([course.id])).quizzes.find(
      (q) => q.coursemodule === quiz.cmid,
    );
    expect(settings, 'quiz settings from the API').toBeDefined();
    const maxGrade = settings?.grade ?? Number.NaN;
    const expected = expectedQuizGrade({ ...quizInput, maxGrade }, 1);
    await asStudent.quizAttempt.start(quiz.cmid);
    await asStudent.quizAttempt.answer('True'); // Q1 correct
    await asStudent.quizAttempt.nextPage();
    await asStudent.quizAttempt.answer(/End-to-end UI tests/); // Q2 wrong
    await asStudent.quizAttempt.finishAndSubmit();
    await asStudent.quizAttempt.expectGrade(expected, maxGrade);
  });

  test('UI-12 marking an activity as done updates course progress', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }) => {
    const course = await factory.course({ enablecompletion: true });
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const reading = await seeder.page(course.id, 'Reading: test levels', 'Unit, API, UI.', true);
    await seeder.page(course.id, 'Reading: test data', 'Create your own data.', true);
    await asStudent.myCourses.goto();
    await asStudent.myCourses.expectProgress(course.fullname, 0);
    await asStudent.course.goto(course.id);
    await asStudent.course.markDone(reading.name);
    await asStudent.myCourses.goto();
    await asStudent.myCourses.expectProgress(course.fullname, 50);
  });
});
