/**
 * Moodle answers almost every failure with HTTP 200 and an error body:
 *   web service:  { exception, errorcode, message, debuginfo? }
 *   token.php:    { error, errorcode, stacktrace?, debuginfo? }
 * The client converts those bodies into this hierarchy so tests can assert on a type
 * (`toBeInstanceOf(MoodleInvalidTokenError)`) or on `errorcode`, never on raw JSON.
 */
export class MoodleApiError extends Error {
  constructor(
    readonly wsfunction: string,
    readonly errorcode: string,
    readonly exception: string,
    message: string,
    readonly debuginfo?: string,
  ) {
    super(`[${wsfunction}] ${exception}/${errorcode}: ${message}`);
    this.name = 'MoodleApiError';
  }
}

export class MoodleInvalidTokenError extends MoodleApiError {
  override name = 'MoodleInvalidTokenError';
}

/** Function exists but is not part of the external service the token belongs to. */
export class MoodleAccessError extends MoodleApiError {
  override name = 'MoodleAccessError';
}

export class MoodleInvalidParameterError extends MoodleApiError {
  override name = 'MoodleInvalidParameterError';
}

/** Error returned by /login/token.php (different body shape from server.php). */
export class MoodleTokenRequestError extends Error {
  constructor(
    readonly errorcode: string,
    message: string,
  ) {
    super(`token.php ${errorcode}: ${message}`);
    this.name = 'MoodleTokenRequestError';
  }
}

/** Transport-level failure: non-2xx status or a body that is not JSON. */
export class MoodleHttpError extends Error {
  constructor(
    readonly status: number,
    readonly bodySnippet: string,
  ) {
    super(`Moodle returned HTTP ${status}: ${bodySnippet}`);
    this.name = 'MoodleHttpError';
  }
}

/** The response was a success body, but not the shape the schema promised. */
export class MoodleSchemaError extends Error {
  constructor(
    readonly wsfunction: string,
    readonly issues: string,
  ) {
    super(`[${wsfunction}] response failed schema validation:\n${issues}`);
    this.name = 'MoodleSchemaError';
  }
}

export function toMoodleError(
  wsfunction: string,
  body: { errorcode: string; exception: string; message: string; debuginfo?: string | undefined },
): MoodleApiError {
  const args = [wsfunction, body.errorcode, body.exception, body.message, body.debuginfo] as const;
  switch (body.errorcode) {
    case 'invalidtoken':
      return new MoodleInvalidTokenError(...args);
    case 'accessexception':
      return new MoodleAccessError(...args);
    case 'invalidparameter':
      return new MoodleInvalidParameterError(...args);
    default:
      return new MoodleApiError(...args);
  }
}
