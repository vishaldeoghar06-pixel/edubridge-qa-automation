import { expect, test } from '../../../fixtures/ui.js';
import {
  buildAnnouncement,
  buildAssignment,
  SUBMISSION_STATUS,
} from '../../../data/shared/builders.js';

test.describe('End-to-end across roles', () => {
  test('UI-13 teacher grades submission with feedback and student sees both in Grades @smoke @regression', async ({
    asStudent,
    asTeacher,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    await asStudent.assignment.goto(assignment.cmid);
    await asStudent.assignment.submitOnlineText('Student answer ready for grading.');
    await asStudent.assignment.expectStatus(SUBMISSION_STATUS.submitted);

    const feedback = 'Clear explanation and well structured.';
    await asTeacher.assignment.gradeStudent(assignment.cmid, builtInUsers.student.id, 85, feedback);

    await asStudent.grades.goto(course.id);
    await asStudent.grades.expectGradeAndFeedback(assignment.name, '85.00', feedback);
  });

  test('UI-14 announcement is visible to enrolled student and hidden from non-enrolled user @regression', async ({
    asTeacher,
    asStudent,
    factory,
    builtInUsers,
    newAnonymousApp,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.teacher.id, course.id, 'teacher');
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const nonEnrolledUser = await factory.user();
    const post = buildAnnouncement(testInfo.workerIndex);

    await asTeacher.course.goto(course.id);
    await asTeacher.course.openAnnouncements();
    await asTeacher.forum.postAnnouncement(post.subject, post.message);

    await asStudent.course.goto(course.id);
    await asStudent.course.openAnnouncements();
    await asStudent.forum.expectPostVisible(post.subject, post.message);

    const guestApp = await newAnonymousApp();
    await guestApp.login.goto();
    await guestApp.login.login(nonEnrolledUser.username, nonEnrolledUser.password);
    await guestApp.course.goto(course.id);
    await expect(guestApp.page.getByText(post.subject)).toBeHidden();
  });
});
