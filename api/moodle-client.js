import { z } from 'zod';
import {
  MoodleHttpError,
  MoodleInvalidTokenError,
  MoodleSchemaError,
  MoodleTokenRequestError,
  toMoodleError,
} from './errors.js';
import { flattenParams } from './params.js';
import { MoodleExceptionSchema, TokenErrorSchema, TokenSuccessSchema } from './schemas/moodle.js';
import { SandboxResetError } from '../utils/sandbox.js';

/** Any zod schema whose parsed output is T (input type is irrelevant to callers). */

/**
 * Generic, typed client for Moodle Web Services built on Playwright's APIRequestContext.
 *
 *   const site = await moodle.call('core_webservice_get_site_info', {}, SiteInfoSchema);
 *
 * - every response is validated with a zod schema, so the return type is real, not a cast;
 * - HTTP-200 error bodies are converted into typed errors (see ./errors.ts);
 * - an "invalidtoken" after the same token has already worked is reported as a sandbox reset.
 */
export class MoodleClient {
  tokenProvenValid = false;
  constructor(request, baseUrl, token) {
    this.request = request;
    this.baseUrl = baseUrl;
    this.token = token;
  }

  async call(wsfunction, params, schema) {
    const response = await this.request.post(`${this.baseUrl}/webservice/rest/server.php`, {
      form: {
        wstoken: this.token,
        wsfunction,
        moodlewsrestformat: 'json',
        ...flattenParams(params),
      },
    });
    const body = await readJson(response);
    const failure = MoodleExceptionSchema.safeParse(body);
    if (failure.success) {
      const error = toMoodleError(wsfunction, failure.data);
      if (error instanceof MoodleInvalidTokenError && this.tokenProvenValid) {
        throw new SandboxResetError(
          `a token that worked earlier in this run is now rejected by ${wsfunction}`,
        );
      }
      throw error;
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new MoodleSchemaError(
        wsfunction,
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'),
      );
    }
    this.tokenProvenValid = true;
    return parsed.data;
  }

  /** Same as `call` but resolves to the typed error instead of throwing, for negative tests. */
  async callExpectingError(wsfunction, params) {
    try {
      await this.call(wsfunction, params, z.unknown());
    } catch (error) {
      if (error instanceof Error) return error;
      throw error;
    }
    throw new Error(`${wsfunction} was expected to fail but succeeded`);
  }

  /**
   * POST /login/token.php. Returns the token or throws MoodleTokenRequestError,
   * whose `errorcode` (e.g. "invalidlogin") tests assert on.
   */
  static async requestToken(request, baseUrl, username, password, service) {
    const response = await request.post(`${baseUrl}/login/token.php`, {
      form: { username, password, service },
    });
    const body = await readJson(response);
    const error = TokenErrorSchema.safeParse(body);
    if (error.success) throw new MoodleTokenRequestError(error.data.errorcode, error.data.error);
    return TokenSuccessSchema.parse(body).token;
  }
}

async function readJson(response) {
  const text = await response.text();
  if (!response.ok()) throw new MoodleHttpError(response.status(), text.slice(0, 300));
  try {
    return JSON.parse(text);
  } catch {
    // Moodle prints an HTML error page when web services are disabled or the site is in maintenance.
    throw new MoodleHttpError(response.status(), `non-JSON body: ${text.slice(0, 300)}`);
  }
}
