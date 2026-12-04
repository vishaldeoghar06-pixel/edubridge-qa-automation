/** Values Moodle's REST protocol accepts after flattening. */
export type MoodleScalar = string | number | boolean;
export type MoodleParam = MoodleScalar | MoodleParam[] | { [key: string]: MoodleParam | undefined };
export type MoodleParams = Record<string, MoodleParam | undefined>;

/**
 * Moodle's REST server expects PHP-style form keys:
 *   { courses: [{ fullname: 'A' }] }  ->  courses[0][fullname]=A
 * Booleans become 1/0 and undefined values are dropped, so optional fields can be passed through.
 */
export function flattenParams(params: MoodleParams): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (value: MoodleParam | undefined, key: string): void => {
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
