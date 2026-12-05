import { expect, test } from '../../../fixtures/ui.js';
import { RESTRICTED_URL_CASES } from '../../../data/ui/ui-cases.js';

test.describe('Role-based access control', () => {
  for (const target of RESTRICTED_URL_CASES) {
    test(`UI-04 student opening ${target.label} gets a permission error @negative @regression`, async ({
      asStudent,
      factory,
      builtInUsers,
    }) => {
      const course = await factory.course();
      await factory.enrol(builtInUsers.student.id, course.id, 'student');

      await asStudent.page.goto(target.buildUrl(course.id));
      await expect(
        asStudent.page
          .getByRole('alert')
          .or(asStudent.page.getByText(/Sorry, you do not have permission|nopermissions|error/i))
          .first(),
      ).toBeVisible();
      await expect(
        asStudent.page.getByRole('heading', { name: target.forbiddenHeading }),
      ).toBeHidden();
    });
  }

  test('UI-04b teacher cannot open site administration and only admin sees Site administration menu @negative @regression', async ({
    asAdmin,
    asTeacher,
    asStudent,
  }) => {
    await asAdmin.dashboard.goto();
    await expect(asAdmin.dashboard.nav.siteAdminLink.first()).toBeVisible();

    await asStudent.dashboard.goto();
    await expect(asStudent.dashboard.nav.siteAdminLink).toHaveCount(0);

    await asTeacher.dashboard.goto();
    await expect(asTeacher.dashboard.nav.siteAdminLink).toHaveCount(0);

    await asTeacher.page.goto('/admin/search.php');
    await expect(
      asTeacher.page
        .getByRole('alert')
        .or(asTeacher.page.getByText(/Sorry, you do not have permission|nopermissions|error/i))
        .first(),
    ).toBeVisible();
    await expect(asTeacher.page.getByRole('heading', { name: 'Site administration' })).toBeHidden();
  });
});
