import { test, expect } from '../../fixtures/index.js';
import { MoodleApiError } from '../../api/errors.js';
import { buildUser } from '../../data/builders.js';
import { WEAK_PASSWORD } from '../../data/api-cases.js';
import { buildAssignment } from '../../data/builders.js';
import { env } from '../../utils/env.js';
import { runId } from '../../utils/run-id.js';

test.describe('Users, enrolments and permissions', { tag: ['@api'] }, () => {
  test(
    'API-06a a user created with a unique run id can be read back',
    { tag: ['@smoke'] },
    async ({ factory, api }) => {
      const user = await factory.user();

      const fetched = await api.getUserByUsername(user.username);

      expect(user.username).toContain(runId);
      expect(fetched).toMatchObject({
        id: user.id,
        username: user.username,
        firstname: user.firstname,
        lastname: user.lastname,
      });
    },
  );

  test(
    'API-06b a password that breaks the site policy is rejected and no user is created',
    { tag: ['@negative'] },
    async ({ api }, testInfo) => {
      const candidate = buildUser(testInfo.workerIndex, { password: WEAK_PASSWORD });

      const error = await api.client.callExpectingError('core_user_create_users', {
        users: [candidate],
      });

      expect(error).toBeInstanceOf(MoodleApiError);
      expect(error.message).toMatch(/password/i);
      expect(await api.getUserByUsername(candidate.username)).toBeUndefined();
    },
  );

  test('API-07 enrol with a role, verify, unenrol, verify again', async ({ factory, api }) => {
    const course = await factory.course();
    const user = await factory.user();

    await factory.enrol(user.id, course.id, 'student');
    const enrolled = await api.enrolledUsers(course.id);
    expect(enrolled.find((u) => u.id === user.id)?.roles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ roleid: env.MOODLE_ROLE_STUDENT_ID, shortname: 'student' }),
      ]),
    );

    await api.unenrol(user.id, course.id);
    expect((await api.enrolledUsers(course.id)).map((u) => u.id)).not.toContain(user.id);
  });

  test('API-09 mod_assign_get_assignments with a student token only returns enrolled courses', async ({
    factory,
    seeder,
    studentApi,
    builtInUsers,
  }, testInfo) => {
    const enrolledCourse = await factory.course();
    const otherCourse = await factory.course();
    await factory.enrol(builtInUsers.student.id, enrolledCourse.id, 'student');
    const visible = await seeder.assignment(
      enrolledCourse.id,
      buildAssignment(testInfo.workerIndex),
    );
    await seeder.assignment(otherCourse.id, buildAssignment(testInfo.workerIndex));

    const result = await studentApi.assignments([enrolledCourse.id, otherCourse.id]);

    expect(result.courses.map((c) => c.id)).toEqual([enrolledCourse.id]);
    expect(result.courses[0]?.assignments.map((a) => a.cmid)).toEqual([visible.cmid]);
    expect(result.warnings.map((w) => w.itemid)).toContain(otherCourse.id);
  });

  test('API-10 factory cleanup deletes the courses and users it created', async ({
    factory,
    api,
  }) => {
    const course = await factory.course();
    const user = await factory.user();
    await factory.enrol(user.id, course.id, 'student');

    const problems = await factory.cleanup();

    expect(problems).toEqual([]);
    expect(await api.getCourseBy('id', course.id)).toBeUndefined();
    expect(await api.getUserByUsername(user.username)).toBeUndefined();
  });
});
