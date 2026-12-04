import { test, expect, MOBILE_SERVICE } from '../../fixtures/index.js';
import { MoodleClient } from '../../api/moodle-client.js';
import { MoodleApi } from '../../api/moodle-api.js';
import {
  MoodleAccessError,
  MoodleInvalidTokenError,
  MoodleTokenRequestError,
} from '../../api/errors.js';
import { SiteInfoSchema } from '../../api/schemas/moodle.js';
import { credentialsFor, env } from '../../utils/env.js';
import { FUNCTION_OUTSIDE_SERVICE, REQUIRED_FUNCTIONS } from '../../utils/required-functions.js';
import { NEVER_ISSUED_TOKEN } from '../../data/api-cases.js';

test.describe('Tokens, site info and error handling', { tag: ['@api'] }, () => {
  test(
    'API-01a student gets a token from token.php for the mobile service',
    { tag: ['@smoke'] },
    async ({ request }) => {
      const { username, password } = credentialsFor('student');

      const token = await MoodleClient.requestToken(
        request,
        env.MOODLE_BASE_URL,
        username,
        password,
        MOBILE_SERVICE,
      );

      expect(token).toMatch(/^[a-f0-9]{32}$/);
    },
  );

  test(
    'API-01b a wrong password returns errorcode invalidlogin',
    { tag: ['@negative'] },
    async ({ request }) => {
      const { username } = credentialsFor('student');

      const error = await MoodleClient.requestToken(
        request,
        env.MOODLE_BASE_URL,
        username,
        'not-the-password',
        MOBILE_SERVICE,
      ).then(
        () => undefined,
        (e) => e,
      );

      expect(error).toBeInstanceOf(MoodleTokenRequestError);
      expect(error).toMatchObject({ errorcode: 'invalidlogin' });
    },
  );

  test(
    'API-02a site info for the admin token matches the schema, user and service functions',
    { tag: ['@smoke'] },
    async ({ api }) => {
      const info = await api.siteInfo();

      expect(SiteInfoSchema.safeParse(info).success).toBe(true);
      expect(info.username).toBe(credentialsFor('admin').username);
      expect(info.functions.map((f) => f.name)).toEqual(
        expect.arrayContaining([...REQUIRED_FUNCTIONS]),
      );
    },
  );

  test('API-02b site info for the student token reflects the student and the mobile service only', async ({
    studentApi,
  }) => {
    const info = await studentApi.siteInfo();
    const functions = info.functions.map((f) => f.name);

    expect(info.username).toBe(credentialsFor('student').username);
    expect(functions).toContain('mod_assign_save_submission');
    expect(functions).not.toContain('core_course_create_courses');
  });

  test(
    'API-03a an invalid token is HTTP 200 with errorcode invalidtoken, surfaced as a typed error',
    { tag: ['@negative'] },
    async ({ request }) => {
      const raw = await request.post(`${env.MOODLE_BASE_URL}/webservice/rest/server.php`, {
        form: {
          wstoken: NEVER_ISSUED_TOKEN,
          wsfunction: 'core_webservice_get_site_info',
          moodlewsrestformat: 'json',
        },
      });
      expect(raw.status()).toBe(200);
      expect(await raw.json()).toMatchObject({ errorcode: 'invalidtoken' });

      const api = new MoodleApi(new MoodleClient(request, env.MOODLE_BASE_URL, NEVER_ISSUED_TOKEN));
      const error = await api.client.callExpectingError('core_webservice_get_site_info', {});
      expect(error).toBeInstanceOf(MoodleInvalidTokenError);
      expect(error).toMatchObject({ errorcode: 'invalidtoken' });
    },
  );

  test(
    'API-03b a function that is not in the service returns errorcode accessexception',
    { tag: ['@negative'] },
    async ({ api }) => {
      const error = await api.client.callExpectingError(FUNCTION_OUTSIDE_SERVICE, {
        cohorts: [
          { categorytype: { type: 'system', value: '' }, name: 'never created', idnumber: 'never' },
        ],
      });

      expect(error).toBeInstanceOf(MoodleAccessError);
      expect(error).toMatchObject({ errorcode: 'accessexception' });
    },
  );
});
