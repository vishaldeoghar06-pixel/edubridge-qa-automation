/** Thrown when Moodle returns a non-2xx HTTP status code. */
export class MoodleHttpError extends Error {
  constructor(status, url, body) {
    super(`Moodle HTTP ${status} from ${url}: ${body.slice(0, 200)}`);
    this.name = 'MoodleHttpError';
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

/** Base error for Moodle's HTTP-200 error payloads ({ exception, errorcode, message }). */
export class MoodleApiError extends Error {
  constructor(wsfunction, errorcode, exception, message) {
    super(`Moodle API error in ${wsfunction} [${errorcode}]: ${message}`);
    this.name = 'MoodleApiError';
    this.wsfunction = wsfunction;
    this.errorcode = errorcode;
    this.exception = exception;
    this.moodleMessage = message;
  }
}

/** Thrown when Moodle rejects a token (expired, wrong, or wiped by hourly reset). */
export class MoodleInvalidTokenError extends MoodleApiError {
  constructor(wsfunction, errorcode, exception, message) {
    super(wsfunction, errorcode, exception, message);
    this.name = 'MoodleInvalidTokenError';
  }
}

/** Thrown when the caller lacks permission/capability for the requested function or resource. */
export class MoodleAccessError extends MoodleApiError {
  constructor(wsfunction, errorcode, exception, message) {
    super(wsfunction, errorcode, exception, message);
    this.name = 'MoodleAccessError';
  }
}

/** Thrown when Moodle rejects request parameters (missing or invalid fields). */
export class MoodleInvalidParameterError extends MoodleApiError {
  constructor(wsfunction, errorcode, exception, message) {
    super(wsfunction, errorcode, exception, message);
    this.name = 'MoodleInvalidParameterError';
  }
}

/** Thrown when /login/token.php rejects credentials or service configuration. */
export class MoodleTokenRequestError extends Error {
  constructor(errorcode, message) {
    super(`Moodle token request failed [${errorcode}]: ${message}`);
    this.name = 'MoodleTokenRequestError';
    this.errorcode = errorcode;
    this.moodleMessage = message;
  }
}

/** Thrown when a Moodle response does not match its expected Zod schema. */
export class MoodleSchemaError extends Error {
  constructor(wsfunction, zodError) {
    super(`Schema validation failed for ${wsfunction}: ${zodError.message}`);
    this.name = 'MoodleSchemaError';
    this.wsfunction = wsfunction;
    this.issues = zodError.issues;
  }
}

/** Thrown when a previously valid admin token fails, indicating an hourly sandbox reset. */
export class SandboxResetError extends Error {
  constructor(causeMessage = '') {
    super(
      `The Moodle sandbox appears to have reset (token rejected${causeMessage ? `: ${causeMessage}` : ''}). ` +
        'Re-run `npm run provision` and restart the test run.',
    );
    this.name = 'SandboxResetError';
  }
}

/** Convert a Moodle HTTP-200 error JSON object into the right typed Error instance. */
export function toMoodleError(wsfunction, body) {
  const errorcode = body.errorcode || 'unknown_error';
  const exception = body.exception || 'moodle_exception';
  const message = body.message || 'Unknown Moodle error';

  if (errorcode === 'invalidtoken' || errorcode === 'tokennotfound') {
    return new MoodleInvalidTokenError(wsfunction, errorcode, exception, message);
  }
  if (errorcode === 'accessexception' || exception === 'required_capability_exception') {
    return new MoodleAccessError(wsfunction, errorcode, exception, message);
  }
  if (errorcode === 'invalidparameter' || exception === 'invalid_parameter_exception') {
    return new MoodleInvalidParameterError(wsfunction, errorcode, exception, message);
  }
  return new MoodleApiError(wsfunction, errorcode, exception, message);
}
