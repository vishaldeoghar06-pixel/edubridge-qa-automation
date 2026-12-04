import { test, expect } from '../../../fixtures/index.js';
import { buildAssignment, buildQuiz } from '../../../data/builders.js';
import { daysFromNow } from '../../../pages/activity-forms.js';

test.describe('Teacher journeys', { tag: ['@regression'] }, () => {
  test(
    'UI-05 a course created through the API shows its full name, short name and category',
    { tag: ['@smoke'] },
    async ({ asAdmin, factory }) => {
      const category = await factory.category();
      const course = await factory.course({ categoryid: category.id });
      await asAdmin.course.goto(course.id);
      await asAdmin.course.expectTitle(course.fullname);
      await asAdmin.courseSettings.goto(course.id);
      await asAdmin.courseSettings.expectValues(course.fullname, course.shortname);
      await asAdmin.courseSearch.search(course.shortname);
      await asAdmin.courseSearch.expectResult(course.fullname, category.name);
    },
  );

  test('UI-06 teacher adds an assignment: empty name is rejected, then it is created with due date and online text', async ({
    asTeacher,
    factory,
    builtInUsers,
    api,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'editingteacher');
    const assignment = buildAssignment(testInfo.workerIndex, { dueInDays: 10 });
    const form = asTeacher.assignmentForm;

    await test.step('open the activity chooser and pick Assignment', async () => {
      await asTeacher.course.goto(course.id);
      await asTeacher.course.addActivity('Assignment');
      await expect(form.name).toBeVisible();
    });

    await test.step('saving without a name shows the required-field message', async () => {
      await form.saveAndDisplay.click();
      await form.validation.expectFieldError(form.name);
    });

    await test.step('fill the form and save', async () => {
      await form.fill(assignment);
      await form.saveAndDisplay.click();
      await expect(asTeacher.assignment.heading).toHaveText(assignment.name);
    });

    await test.step('Moodle stored the due date and enabled online text', async () => {
      const { courses } = await api.assignments([course.id]);
      const saved = courses[0]?.assignments.find((a) => a.name === assignment.name);
      expect(saved, 'assignment returned by the API').toBeDefined();
      const expectedDue = daysFromNow(10);
      expect(new Date((saved?.duedate ?? 0) * 1000).toDateString()).toBe(
        expectedDue.toDateString(),
      );
      expect(saved?.configs).toContainEqual(
        expect.objectContaining({
          plugin: 'onlinetext',
          subtype: 'assignsubmission',
          name: 'enabled',
          value: '1',
        }),
      );
    });
  });

  test('UI-07 teacher enrols a student manually and the student sees the course under My courses', async ({
    asTeacher,
    asStudent,
    factory,
    builtInUsers,
  }) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'editingteacher');
    const student = builtInUsers.student;

    await test.step('teacher enrols the student from Participants', async () => {
      await asTeacher.participants.goto(course.id);
      await asTeacher.participants.enrolUser(student.fullname, new RegExp(student.fullname));
      await asTeacher.participants.expectParticipant(student.fullname, 'Student');
    });

    await test.step('student (separate context and session) sees the course', async () => {
      await asStudent.myCourses.goto();
      await asStudent.myCourses.expectCourseListed(course.fullname);
    });
  });

  test('UI-08 teacher creates a quiz with a True/False and a Multiple-choice question', async ({
    asTeacher,
    factory,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'editingteacher');
    const quiz = buildQuiz(testInfo.workerIndex);
    await asTeacher.course.goto(course.id);
    await asTeacher.course.addActivity('Quiz');
    await asTeacher.quizForm.name.fill(quiz.name);
    await asTeacher.quizForm.saveAndDisplay.click();
    await expect(asTeacher.quizForm.heading).toHaveText(quiz.name);
    await asTeacher.page.getByRole('link', { name: 'Questions' }).first().click();
    for (const question of quiz.questions) await asTeacher.quizEdit.addQuestion(question);
    await asTeacher.quizEdit.expectQuestions(quiz.questions.map((q) => q.name));
  });
});
