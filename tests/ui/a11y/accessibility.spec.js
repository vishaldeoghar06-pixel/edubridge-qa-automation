import { test, expect } from '../../../fixtures/index.js';
import { auditPage } from '../../../utils/a11y.js';
import { buildAssignment } from '../../../data/builders.js';

/**
 * Accessibility gate. Violations of every impact are reported (attachment + annotation);
 * the test fails only on *new* critical violations, i.e. critical rules not already listed for
 * that page in data/a11y/baseline.json. See README "Accessibility baseline".
 */
test.describe('Accessibility', { tag: ['@a11y', '@regression'] }, () => {
  test('UI-15a login page has no new critical violations', async ({ app }, testInfo) => {
    await app.login.goto();
    const result = await auditPage(app.page, 'login', testInfo);
    expect(result.newBlocking, 'new critical violations').toEqual([]);
  });

  test('UI-15b course page has no new critical violations', async ({
    asStudent,
    factory,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    await asStudent.course.goto(course.id);
    await asStudent.course.expectTitle(course.fullname);
    const result = await auditPage(asStudent.page, 'course', testInfo);
    expect(result.newBlocking, 'new critical violations').toEqual([]);
  });

  test('UI-15c assignment submission page has no new critical violations', async ({
    asStudent,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const course = await factory.course();
    await factory.enrol(builtInUsers.student.id, course.id, 'student');
    const assignment = await seeder.assignment(course.id, buildAssignment(testInfo.workerIndex));
    await asStudent.assignment.gotoEditSubmission(assignment.cmid);
    await expect(asStudent.assignment.saveChanges).toBeVisible();
    const result = await auditPage(asStudent.page, 'assignment-submission', testInfo);
    expect(result.newBlocking, 'new critical violations').toEqual([]);
  });
});
