import {
  MoodleHttpError,
  MoodleSchemaError,
  MoodleTokenRequestError,
  toMoodleError,
} from './errors.js';
import { TokenResponseSchema } from './schemas.js';

/**
 * Flatten nested JS objects/arrays into Moodle's form-encoded key format.
 * Example: { courses: [{ fullname: 'QA' }] } -> { 'courses[0][fullname]': 'QA' }
 */
function flattenParams(value, prefix = '', out = {}) {
  if (value === undefined || value === null) {
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      flattenParams(item, `${prefix}[${index}]`, out);
    });
    return out;
  }
  if (typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      const nextKey = prefix ? `${prefix}[${key}]` : key;
      flattenParams(val, nextKey, out);
    }
    return out;
  }
  out[prefix] = String(value);
  return out;
}

/**
 * Generic Moodle Web Services REST client built on Playwright's APIRequestContext.
 * Automatically turns HTTP-200 Moodle error bodies into typed errors and validates responses with Zod.
 */
export class MoodleClient {
  constructor(request, baseUrl, token) {
    this.request = request;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
  }

  /** Call a Moodle web service function and validate the JSON response if a schema is passed. */
  async call(wsfunction, params = {}, schema = null) {
    const url = `${this.baseUrl}/webservice/rest/server.php`;
    const form = flattenParams({
      wstoken: this.token,
      wsfunction,
      moodlewsrestformat: 'json',
      ...params,
    });

    const response = await this.request.post(url, { form });
    const rawBody = await response.text();

    if (!response.ok()) {
      throw new MoodleHttpError(response.status(), url, rawBody);
    }

    const data = rawBody ? JSON.parse(rawBody) : null;

    // Moodle returns HTTP 200 with { exception, errorcode, message } when an API call fails.
    if (
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data.exception || data.errorcode)
    ) {
      throw toMoodleError(wsfunction, data);
    }

    if (schema) {
      const parsed = schema.safeParse(data);
      if (!parsed.success) {
        throw new MoodleSchemaError(wsfunction, parsed.error);
      }
      return parsed.data;
    }

    return data;
  }

  /** Call a Moodle function expecting it to fail with a MoodleApiError (useful for negative tests). */
  async callExpectingError(wsfunction, params = {}) {
    try {
      await this.call(wsfunction, params);
    } catch (error) {
      return error;
    }
    throw new Error(`Expected ${wsfunction} to fail, but it succeeded.`);
  }
}

/** Request a web-service token from /login/token.php using Playwright's APIRequestContext. */
export async function requestToken(request, baseUrl, username, password, service) {
  const url = `${baseUrl.replace(/\/+$/, '')}/login/token.php`;
  const response = await request.post(url, {
    form: { username, password, service },
  });
  const rawBody = await response.text();
  if (!response.ok()) {
    throw new MoodleHttpError(response.status(), url, rawBody);
  }
  const data = JSON.parse(rawBody);
  if (data.error || data.errorcode) {
    throw new MoodleTokenRequestError(data.errorcode || 'unknown_error', data.error || 'Failed');
  }
  const parsed = TokenResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new MoodleSchemaError('login/token.php', parsed.error);
  }
  return parsed.data.token;
}
