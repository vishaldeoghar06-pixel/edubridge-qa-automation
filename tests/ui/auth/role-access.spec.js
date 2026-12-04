import { test, expect } from '../../../fixtures/index.js';
import { STUDENT_RESTRICTED_URLS } from '../../../data/ui-cases.js';

test.describe('Role-based access', { tag: ['@regression', '@negative'] }, () => {
  for (const target of STUDENT_RESTRICTED_URLS) {
    test(`UI-04 student opening ${target.name} gets a permission error`, async ({
      asStudent,
      factory,
      builtInUsers,
    }) => {
      // Enrolled, so a refusal can only come from missing capabilities, not from enrolment.
      const course = await factory.course();
      await factory.enrol(builtInUsers.student.id, course.id, 'student');
      await asStudent.page.goto(target.path.replace('{courseId}', String(course.id)));
      await asStudent.course.expectAccessDenied();
      await expect(
        asStudent.page.getByRole('heading', { name: target.forbiddenHeading }),
      ).toHaveCount(0);
    });
  }
});
