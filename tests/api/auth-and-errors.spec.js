import {
  MoodleAccessError,
  MoodleInvalidTokenError,
  MoodleTokenRequestError,
} from '../../api/errors.js';
import { MoodleApi } from '../../api/moodle-api.js';
import { MoodleClient, requestToken } from '../../api/moodle-client.js';
import { DISALLOWED_WS_FUNCTION, INVALID_TOKEN } from '../../data/api/api-cases.js';
import { expect, test } from '../../fixtures/api.js';
import { env, getCredentials } from '../../utils/env.js';

test.describe('API auth, site info, and typed errors @api', () => {
  test('API-01a student gets mobile token and provisioned admin token works @smoke', async ({
    request,
    api,
  }) => {
    const student = getCredentials('student');
    const studentToken = await requestToken(
      request,
      env.MOODLE_BASE_URL,
      student.username,
      student.password,
      'moodle_mobile_app',
    );
    expect(studentToken.length).toBeGreaterThan(10);

    const adminInfo = await api.getSiteInfo();
    expect(adminInfo.username).toBe(env.MOODLE_ADMIN_USERNAME);
  });

  test('API-01b wrong password to token.php returns MoodleTokenRequestError @negative', async ({
    request,
  }) => {
    const student = getCredentials('student');
    let caught;
    try {
      await requestToken(
        request,
        env.MOODLE_BASE_URL,
        student.username,
        'wrong-password-123',
        'moodle_mobile_app',
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MoodleTokenRequestError);
    expect(caught.errorcode).toBe('invalidlogin');
  });

  test('API-02 get_site_info matches schema, username, and allowed functions per token @smoke', async ({
    request,
    api,
  }) => {
    const adminInfo = await api.getSiteInfo();
    expect(adminInfo.username).toBe(env.MOODLE_ADMIN_USERNAME);
    const adminFunctions = adminInfo.functions.map((f) => f.name);
    expect(adminFunctions).toContain('core_course_create_courses');
    expect(adminFunctions).not.toContain(DISALLOWED_WS_FUNCTION);

    const student = getCredentials('student');
    const studentToken = await requestToken(
      request,
      env.MOODLE_BASE_URL,
      student.username,
      student.password,
      'moodle_mobile_app',
    );
    const studentApi = new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, studentToken));
    const studentInfo = await studentApi.getSiteInfo();
    expect(studentInfo.username).toBe(student.username);
    expect(studentInfo.functions.map((f) => f.name)).toContain('mod_assign_get_assignments');
  });

  test('API-03a invalid token returns HTTP 200 error mapped to MoodleInvalidTokenError @negative', async ({
    request,
  }) => {
    const badClient = new MoodleClient(request, env.MOODLE_BASE_URL, INVALID_TOKEN);
    const error = await badClient.callExpectingError('core_webservice_get_site_info');
    expect(error).toBeInstanceOf(MoodleInvalidTokenError);
    expect(error.errorcode).toBe('invalidtoken');
  });

  test('API-03b function outside service returns HTTP 200 error mapped to MoodleAccessError @negative', async ({
    api,
  }) => {
    const error = await api.client.callExpectingError(DISALLOWED_WS_FUNCTION);
    expect(error).toBeInstanceOf(MoodleAccessError);
    expect(error.errorcode).toBe('accessexception');
  });
});
