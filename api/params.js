/** Values Moodle's REST protocol accepts after flattening. */

/**
 * Moodle's REST server expects PHP-style form keys:
 *   { courses: [{ fullname: 'A' }] }  ->  courses[0][fullname]=A
 * Booleans become 1/0 and undefined values are dropped, so optional fields can be passed through.
 */
export function flattenParams(params) {
  const out = {};
  const walk = (value, key) => {
    if (value === undefined) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        walk(item, `${key}[${index}]`);
      });
    } else if (typeof value === 'object') {
      for (const [child, childValue] of Object.entries(value)) walk(childValue, `${key}[${child}]`);
    } else if (typeof value === 'boolean') {
      out[key] = value ? '1' : '0';
    } else {
      out[key] = String(value);
    }
  };
  for (const [key, value] of Object.entries(params)) walk(value, key);
  return out;
}
