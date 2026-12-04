import { test, expect } from '../../../fixtures/index.js';
import { buildAssignment } from '../../../data/builders.js';
import { uniqueId } from '../../../utils/run-id.js';

test.describe('End-to-end across roles', { tag: ['@regression'] }, () => {
  test(
    'UI-13 teacher grades a submission with feedback and the student sees both in Grades',
    { tag: ['@smoke'] },
    async ({ asTeacher, asStudent, factory, seeder, studentApi, builtInUsers }, testInfo) => {
      const course = await factory.course();
      await factory.enrol(builtInUsers.teacher.id, course.id, 'editingteacher');
      await factory.enrol(builtInUsers.student.id, course.id, 'student');
      const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));
      // The submission is set-up, not the behaviour under test: create it through the API.
      await studentApi.submitOnlineText(assignment.instance, 'My answer about test independence.');
      const grade = 80;
      const feedback = `Clear argument - ${uniqueId(testInfo.workerIndex).slice(-6)}`;

      await test.step('teacher grades in the grader', async () => {
        await asTeacher.grader.goto(assignment.cmid, builtInUsers.student.id);
        await asTeacher.grader.gradeWithFeedback(grade, feedback);
      });

      await test.step('student sees the same grade and feedback in Grades', async () => {
        await asStudent.grades.goto(course.id);
        await asStudent.grades.expectGrade(assignment.name, grade.toFixed(2), feedback);
      });
    },
  );

  test('UI-14 an announcement is visible to an enrolled student and not to a non-enrolled user', async ({
    asTeacher,
    asStudent,
    newAnonymousApp,
    factory,
    builtInUsers,
    api,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'editingteacher');
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const outsider = await factory.user();
    const subject = `Exam moved ${uniqueId(testInfo.workerIndex).slice(-6)}`;
    await asTeacher.announcements.openFromCourse(course.id);
    await asTeacher.announcements.post(subject, 'The exam is now on Friday.');
    await asStudent.announcements.openFromCourse(course.id);
    await expect(asStudent.announcements.discussion(subject)).toBeVisible();
    const contents = await api.getContents(course.id);
    const forum = contents.flatMap((s) => s.modules).find((m) => m.modname === 'forum');
    expect(forum, 'Announcements forum exists').toBeDefined();
    const stranger = await newAnonymousApp();
    await stranger.login.goto();
    await stranger.login.loginAndWaitForDashboard(outsider);
    await stranger.page.goto(`/mod/forum/view.php?id=${forum?.id ?? 0}`);
    await stranger.course.expectAccessDenied();
    await expect(stranger.page.getByText(subject)).toHaveCount(0);
  });
});
