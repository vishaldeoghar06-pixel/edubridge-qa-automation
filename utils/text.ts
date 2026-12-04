/** Escape a literal string for use inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Literal-text RegExp, optionally anchored, for locator name / text matching. */
export function literal(value: string, anchored = false): RegExp {
  const body = escapeRegExp(value);
  return new RegExp(anchored ? `^${body}$` : body);
}
