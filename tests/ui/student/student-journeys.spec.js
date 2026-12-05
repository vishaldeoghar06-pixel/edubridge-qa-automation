import { expect, test } from '../../../fixtures/ui.js';
import { buildAssignment, buildQuiz, SUBMISSION_STATUS } from '../../../data/shared/builders.js';
import { makeUniqueTitle } from '../../../utils/run-id.js';

test.describe('Student journeys', () => {
  test('UI-09 student submits online-text assignment and status becomes Submitted for grading @smoke', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    await asStudent.assignment.goto(assignment.cmid);
    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);

    await asStudent.assignment.submitOnlineText('Automated student online text submission.');
    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.submitted);
  });

  test('UI-10 submitting an empty online-text answer is blocked and status stays No attempt @negative', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    await asStudent.assignment.goto(assignment.cmid);
    await asStudent.assignment.submitEmptyOnlineText();
    await asStudent.assignment.expectEmptySubmissionBlocked();

    await asStudent.assignment.goto(assignment.cmid);
    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.notSubmitted);
  });

  test('UI-11 student attempts quiz (1 right, 1 wrong) and sees calculated score @regression', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const quizData = buildQuiz(testInfo.workerIndex);
    const quiz = await seeder.quiz(course.id, quizData);

    const correctCount = 1;
    const totalQuestions = quizData.questions.length;
    const expectedScore = ((correctCount / totalQuestions) * quizData.maxGrade).toFixed(2);
    const expectedMax = quizData.maxGrade.toFixed(2);

    await asStudent.quiz.goto(quiz.cmid);
    await asStudent.quiz.attemptAndSubmit([
      quizData.questions[0].correctAnswer,
      quizData.questions[1].wrongChoice,
    ]);
    await asStudent.quiz.expectGradeSummary(`${expectedScore} out of ${expectedMax}`);
  });

  test('UI-12 student marks an activity as done and course progress updates @regression', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course({ enablecompletion: 1 });
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const activityName = makeUniqueTitle('Lesson Page', testInfo.workerIndex);
    await seeder.pageWithCompletion(course.id, activityName);

    await asStudent.course.goto(course.id);
    await asStudent.course.markActivityAsDone(activityName);

    await asStudent.myCourses.goto();
    await expect(asStudent.page.getByText(/100% complete/i).first()).toBeVisible();
  });
});
