import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z, type ZodType, type ZodTypeDef } from 'zod';
import {
  MoodleHttpError,
  MoodleInvalidTokenError,
  MoodleSchemaError,
  MoodleTokenRequestError,
  toMoodleError,
} from './errors';
import { flattenParams, type MoodleParams } from './params';
import { MoodleExceptionSchema, TokenErrorSchema, TokenSuccessSchema } from './schemas/moodle';
import { SandboxResetError } from '../utils/sandbox';

/** Any zod schema whose parsed output is T (input type is irrelevant to callers). */
export type Schema<T> = ZodType<T, ZodTypeDef, unknown>;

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
  private tokenProvenValid = false;

  constructor(
    private readonly request: APIRequestContext,
    private readonly baseUrl: string,
    private readonly token: string,
  ) {}

  async call<T>(wsfunction: string, params: MoodleParams, schema: Schema<T>): Promise<T> {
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
  async callExpectingError(wsfunction: string, params: MoodleParams): Promise<Error> {
    try {
      await this.call(wsfunction, params, z.unknown());
    } catch (error: unknown) {
      if (error instanceof Error) return error;
      throw error;
    }
    throw new Error(`${wsfunction} was expected to fail but succeeded`);
  }

  /**
   * POST /login/token.php. Returns the token or throws MoodleTokenRequestError,
   * whose `errorcode` (e.g. "invalidlogin") tests assert on.
   */
  static async requestToken(
    request: APIRequestContext,
    baseUrl: string,
    username: string,
    password: string,
    service: string,
  ): Promise<string> {
    const response = await request.post(`${baseUrl}/login/token.php`, {
      form: { username, password, service },
    });
    const body = await readJson(response);
    const error = TokenErrorSchema.safeParse(body);
    if (error.success) throw new MoodleTokenRequestError(error.data.errorcode, error.data.error);
    return TokenSuccessSchema.parse(body).token;
  }
}

async function readJson(response: APIResponse): Promise<unknown> {
  const text = await response.text();
  if (!response.ok()) throw new MoodleHttpError(response.status(), text.slice(0, 300));
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // Moodle prints an HTML error page when web services are disabled or the site is in maintenance.
    throw new MoodleHttpError(response.status(), `non-JSON body: ${text.slice(0, 300)}`);
  }
}
