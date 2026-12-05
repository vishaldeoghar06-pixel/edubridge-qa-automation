import { expect, test } from '../../../fixtures/ui.js';
import { buildAssignment, buildQuiz } from '../../../data/shared/builders.js';

test.describe('Teacher journeys', () => {
  test('UI-05 API-created course shows full name, short name, and category in UI @smoke @regression', async ({
    asTeacher,
    api,
    factory,
    builtInUsers,
  }) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');
    const categoryName = await api.getCategoryNameById(course.categoryid);

    await asTeacher.course.goto(course.id);
    await asTeacher.course.expectCourseHeading(course.fullname);
    await asTeacher.course.expectCourseSettings(course.id, {
      fullname: course.fullname,
      shortname: course.shortname,
      categoryName,
    });
  });

  test('UI-06 teacher adds an assignment after verifying mandatory name validation @regression', async ({
    asTeacher,
    factory,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');
    const assignment = buildAssignment(testInfo.workerIndex);

    await asTeacher.assignment.createWithValidationCheck(course.id, assignment);
    await expect(asTeacher.page.getByRole('link', { name: assignment.name }).first()).toBeVisible();
  });

  test('UI-07 teacher enrols a student via UI and student sees course in My courses @regression', async ({
    asTeacher,
    asStudent,
    factory,
    builtInUsers,
  }) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');

    await asTeacher.course.enrolUserInUI(course.id, builtInUsers.student.username, 'Student');

    await asStudent.myCourses.goto();
    await asStudent.myCourses.expectCourseVisible(course.fullname);
  });

  test('UI-08 teacher creates a quiz with a True/False and a Multiple-choice question @regression', async ({
    asTeacher,
    factory,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');
    const quiz = buildQuiz(testInfo.workerIndex);

    await asTeacher.quiz.createQuiz(course.id, quiz);
    await asTeacher.quiz.openQuestionsTab();
    await asTeacher.quiz.addTrueFalseQuestion(quiz.questions[0]);
    await asTeacher.quiz.addMultipleChoiceQuestion(quiz.questions[1]);

    await expect(asTeacher.page.getByText(quiz.questions[0].name)).toBeVisible();
    await expect(asTeacher.page.getByText(quiz.questions[1].name)).toBeVisible();
  });

  test('UI-05b course creation form rejects empty required fields and duplicate short name @negative @regression', async ({
    asAdmin,
    factory,
  }) => {
    const existingCourse = await factory.course();

    await asAdmin.page.goto('/course/edit.php?category=1');
    await asAdmin.page.getByRole('button', { name: 'Save and display' }).click();
    await expect(asAdmin.page.getByText('Missing full name')).toBeVisible();
    await expect(asAdmin.page.getByText('Missing short name')).toBeVisible();

    await asAdmin.page
      .getByRole('textbox', { name: 'Course full name' })
      .fill(`${existingCourse.fullname} Dup`);
    await asAdmin.page
      .getByRole('textbox', { name: 'Course short name' })
      .fill(existingCourse.shortname);
    await asAdmin.page.getByRole('button', { name: 'Save and display' }).click();
    await expect(
      asAdmin.page.getByText(/Short name is already used|shortname.*already/i).first(),
    ).toBeVisible();
  });
});
