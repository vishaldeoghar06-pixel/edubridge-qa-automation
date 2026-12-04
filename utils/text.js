/** Escape a literal string for use inside a RegExp. */
export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Literal-text RegExp, optionally anchored, for locator name / text matching. */
export function literal(value, anchored = false) {
  const body = escapeRegExp(value);
  return new RegExp(anchored ? `^${body}$` : body);
}
