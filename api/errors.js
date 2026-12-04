/**
 * Moodle answers almost every failure with HTTP 200 and an error body:
 *   web service:  { exception, errorcode, message, debuginfo? }
 *   token.php:    { error, errorcode, stacktrace?, debuginfo? }
 * The client converts those bodies into this hierarchy so tests can assert on a type
 * (`toBeInstanceOf(MoodleInvalidTokenError)`) or on `errorcode`, never on raw JSON.
 */
export class MoodleApiError extends Error {
  constructor(wsfunction, errorcode, exception, message, debuginfo) {
    super(`[${wsfunction}] ${exception}/${errorcode}: ${message}`);
    this.wsfunction = wsfunction;
    this.errorcode = errorcode;
    this.exception = exception;
    this.debuginfo = debuginfo;
    this.name = 'MoodleApiError';
  }
}

export class MoodleInvalidTokenError extends MoodleApiError {
  name = 'MoodleInvalidTokenError';
}

/** Function exists but is not part of the external service the token belongs to. */
export class MoodleAccessError extends MoodleApiError {
  name = 'MoodleAccessError';
}

export class MoodleInvalidParameterError extends MoodleApiError {
  name = 'MoodleInvalidParameterError';
}

/** Error returned by /login/token.php (different body shape from server.php). */
export class MoodleTokenRequestError extends Error {
  constructor(errorcode, message) {
    super(`token.php ${errorcode}: ${message}`);
    this.errorcode = errorcode;
    this.name = 'MoodleTokenRequestError';
  }
}

/** Transport-level failure: non-2xx status or a body that is not JSON. */
export class MoodleHttpError extends Error {
  constructor(status, bodySnippet) {
    super(`Moodle returned HTTP ${status}: ${bodySnippet}`);
    this.status = status;
    this.bodySnippet = bodySnippet;
    this.name = 'MoodleHttpError';
  }
}

/** The response was a success body, but not the shape the schema promised. */
export class MoodleSchemaError extends Error {
  constructor(wsfunction, issues) {
    super(`[${wsfunction}] response failed schema validation:\n${issues}`);
    this.wsfunction = wsfunction;
    this.issues = issues;
    this.name = 'MoodleSchemaError';
  }
}

export function toMoodleError(wsfunction, body) {
  const args = [wsfunction, body.errorcode, body.exception, body.message, body.debuginfo];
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
