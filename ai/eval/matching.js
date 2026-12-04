/**
 * Matching strategy for non-deterministic answers. Exact string comparison is useless for LLM
 * output, so answers are compared on *facts*:
 *  - normalise: lower-case, strip punctuation, collapse whitespace;
 *  - a fact is a list of acceptable phrasings (synonyms / paraphrases) - any one may match;
 *  - an answer passes when every expected fact matches (all-of over any-of).
 * This is deterministic, explainable and cheap. LLM-as-a-judge is reserved for qualities that
 * cannot be expressed as facts (see README).
 */
export function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {string} answer
 * @param {string[][]} expectedFacts
 * @returns {{ passed: boolean, missing: string[][] }}
 */
export function matchFacts(answer, expectedFacts) {
  const text = normalise(answer);
  const missing = expectedFacts.filter(
    (alternatives) => !alternatives.some((p) => text.includes(normalise(p))),
  );
  return { passed: missing.length === 0, missing };
}

const STOP = new Set(
  'a an the and or of to in on at for from by with as is are was be it its this that these those which who what when how why can so such because while than then also only each one'.split(
    ' ',
  ),
);

function contentWords(text) {
  return normalise(text)
    .split(' ')
    .filter((w) => w.length > 2 && !STOP.has(w));
}

/**
 * Share of the answer's content words that appear in the cited quotes (0..1).
 * 1.0 means every content word is backed by cited lesson text.
 */
export function supportRatio(answer, quotes) {
  const words = contentWords(answer);
  if (!words.length) return 1;
  const cited = new Set(quotes.flatMap(contentWords));
  return words.filter((w) => cited.has(w)).length / words.length;
}
