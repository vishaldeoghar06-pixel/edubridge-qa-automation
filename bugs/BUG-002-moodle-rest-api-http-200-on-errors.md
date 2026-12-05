# BUG-002: Moodle Web Services REST Endpoint Returns `HTTP 200 OK` for Authentication, Authorization, and Validation Failures

- **Issue Key:** `BUG-002`
- **Issue Type:** Bug (API Contract / HTTP Semantics)
- **Title:** `POST /webservice/rest/server.php` returns `HTTP 200 OK` with JSON error payload (`invalidtoken`, `accessexception`, `invalidparameter`) instead of standard HTTP `4xx` status codes
- **Environment & Version:**
  - Target Endpoint: `https://sandbox.moodledemo.net/webservice/rest/server.php` (Moodle `5.3`)
  - Client: Playwright `APIRequestContext` (`api/moodle-client.js`) and Node `fetch` / Newman (`postman/edubridge-moodle.postman_collection.json`)
- **Severity:** Major
- **Priority:** P2 – High

---

## Preconditions

1. Moodle Web Services REST protocol is enabled on `https://sandbox.moodledemo.net`.
2. Caller sends `moodlewsrestformat=json` to `/webservice/rest/server.php` with an invalid token (`00000000000000000000000000000000`), a disallowed `wsfunction` (`core_calendar_get_calendar_events`), or invalid parameters.

---

## Steps to Reproduce

1. Send a `POST` form request to `https://sandbox.moodledemo.net/webservice/rest/server.php` with:
   - `wstoken=00000000000000000000000000000000`
   - `wsfunction=core_webservice_get_site_info`
   - `moodlewsrestformat=json`
2. Inspect both the HTTP response status line and the JSON body (also covered in `tests/api/auth-and-errors.spec.js` `API-03a` and `API-03b`).

---

## Expected Result

- Authentication errors (`invalidtoken`) return `HTTP 401 Unauthorized`.
- Permission/service scope errors (`accessexception`) return `HTTP 403 Forbidden`.
- Parameter validation / duplicate shortname errors (`invalidparameter`) return `HTTP 400 Bad Request` or `422 Unprocessable Entity`.
- Monitoring proxies, API gateways, and `response.ok()` checks can distinguish failed calls from successful ones by HTTP status code alone.

---

## Actual Result

- Moodle returns **`HTTP 200 OK`** (`response.ok() === true`) while embedding the failure inside the JSON body:

```json
{
  "exception": "core\\exception\\moodle_exception",
  "errorcode": "invalidtoken",
  "message": "Invalid token - token not found"
}
```

- The exact same `HTTP 200 OK` wrapping occurs for `accessexception` (when a function is excluded from the external service) and `invalidparameter` (duplicate course `shortname` or `fullname` > `1333` chars). Any API client or Postman test that only asserts `response.status === 200` silently passes broken requests.

---

## Evidence

- Captured live response from `https://sandbox.moodledemo.net/webservice/rest/server.php`:
  - [bug-002-api-http200-error.json](evidence/bug-002-api-http200-error.json)
- Verified in `tests/api/auth-and-errors.spec.js` (`API-03a`, `API-03b`) where `api/moodle-client.js` must inspect `(data.exception || data.errorcode)` on `HTTP 200` responses and map them via `toMoodleError()` in `api/errors.js`.

---

## Developer Fix Notes

1. **Server-side (if REST semantics are desired):** Configure Moodle's REST server exception handler or API gateway adapter to map `invalidtoken` -> `401`, `required_capability_exception` / `accessexception` -> `403`, and `invalid_parameter_exception` -> `400`.
2. **Client-side safeguard (already implemented in our framework):** Never treat `response.ok()` as success for `/webservice/rest/server.php`; always check JSON keys `exception` / `errorcode` first and validate success payloads with Zod schemas (`api/schemas.js`).
