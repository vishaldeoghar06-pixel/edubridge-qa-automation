import { MoodleApiError } from '../../api/errors.js';
import { MoodleApi } from '../../api/moodle-api.js';
import { MoodleClient, requestToken } from '../../api/moodle-client.js';
import { TestDataFactory } from '../../data/shared/factory.js';
import { WEAK_PASSWORD } from '../../data/api/api-cases.js';
import { buildAssignment, buildUser } from '../../data/shared/builders.js';
import { expect, test } from '../../fixtures/api.js';
import { env, getCredentials } from '../../utils/env.js';
import { runId } from '../../utils/run-id.js';

test.describe('API users, enrolments, permissions, and cleanup @api', () => {
  test('API-06a create user with unique run ID and read it back', async ({ api, factory }) => {
    const created = await factory.user();
    expect(created.username).toContain(runId);

    const fetched = await api.getUserByUsername(created.username);
    expect(fetched).not.toBeNull();
    expect(fetched.id).toBe(created.id);
    expect(fetched.username).toBe(created.username);
  });

  test('API-06b weak password breaking site policy is rejected @negative', async ({
    api,
  }, testInfo) => {
    const invalidUser = buildUser(testInfo.workerIndex, { password: WEAK_PASSWORD });
    const error = await api.client.callExpectingError('core_user_create_users', {
      users: [invalidUser],
    });

    expect(error).toBeInstanceOf(MoodleApiError);
  });

  test('API-07 enrol user with student role, verify, then unenrol and verify', async ({
    api,
    factory,
  }) => {
    const course = await factory.course();
    const user = await factory.user();

    await factory.enrol(user.id, course.id, 'student');
    const enrolledBefore = await api.getEnrolledUsers(course.id);
    const enrolledUser = enrolledBefore.find((u) => u.id === user.id);
    expect(enrolledUser).toBeDefined();
    expect(enrolledUser.roles.map((r) => r.shortname)).toContain('student');

    await api.unenrolUser(user.id, course.id);
    const enrolledAfter = await api.getEnrolledUsers(course.id);
    expect(enrolledAfter.find((u) => u.id === user.id)).toBeUndefined();
  });

  test('API-09 mod_assign_get_assignments with student token returns only enrolled courses', async ({
    request,
    factory,
    seeder,
    builtInUsers,
  }, testInfo) => {
    const enrolledCourse = await factory.course();
    const otherCourse = await factory.course();
    await factory.enrol(builtInUsers.student.id, enrolledCourse.id, 'student');

    const visibleAssignment = await seeder.assignment(
      enrolledCourse.id,
      buildAssignment(testInfo.workerIndex, { name: `Visible ${Date.now()}` }),
    );
    await seeder.assignment(
      otherCourse.id,
      buildAssignment(testInfo.workerIndex, { name: `Hidden ${Date.now()}` }),
    );

    const studentCreds = getCredentials('student');
    const studentToken = await requestToken(
      request,
      env.MOODLE_BASE_URL,
      studentCreds.username,
      studentCreds.password,
      'moodle_mobile_app',
    );
    const studentApi = new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, studentToken));

    const result = await studentApi.getAssignments([enrolledCourse.id, otherCourse.id]);
    const returnedCourseIds = result.courses.map((c) => c.id);
    expect(returnedCourseIds).toContain(enrolledCourse.id);
    expect(returnedCourseIds).not.toContain(otherCourse.id);

    const foundCourse = result.courses.find((c) => c.id === enrolledCourse.id);
    expect(foundCourse.assignments.map((a) => a.cmid)).toContain(visibleAssignment.cmid);
  });

  test('API-10 factory creates course and user and cleanup deletes both cleanly', async ({
    api,
  }, testInfo) => {
    const localFactory = new TestDataFactory(api, testInfo.workerIndex);
    const course = await localFactory.course();
    const user = await localFactory.user();

    expect(await api.getCourseByShortName(course.shortname)).not.toBeNull();
    expect(await api.getUserByUsername(user.username)).not.toBeNull();

    await localFactory.cleanup();

    expect(await api.getCourseByShortName(course.shortname)).toBeNull();
    expect(await api.getUserByUsername(user.username)).toBeNull();
  });
});
