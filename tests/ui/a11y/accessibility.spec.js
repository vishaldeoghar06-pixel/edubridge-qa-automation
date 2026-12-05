import { test } from '../../../fixtures/ui.js';
import { buildAssignment } from '../../../data/shared/builders.js';
import { assertPageAccessibility } from '../../../utils/ui/a11y.js';

test.describe('Accessibility checks @a11y', () => {
  test('UI-15a login page has no new critical accessibility violations', async ({
    app,
  }, testInfo) => {
    await app.login.goto();
    await assertPageAccessibility(app.page, testInfo, 'login');
  });

  test('UI-15b course page has no new critical accessibility violations', async ({
    asStudent,
    factory,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');

    await asStudent.course.goto(course.id);
    await assertPageAccessibility(asStudent.page, testInfo, 'course');
  });

  test('UI-15c assignment submission page has no new critical accessibility violations', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));

    await asStudent.assignment.gotoSubmissionForm(assignment.cmid);
    await assertPageAccessibility(asStudent.page, testInfo, 'assignmentSubmission');
  });
});
